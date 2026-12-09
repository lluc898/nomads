export type RateLimit = { limit: number; windowMs: number };

type Entry = { count: number; expiresAt: number };
type RateLimitState = {
  buckets: Map<string, Entry>;
  lastSweep: number;
  capSweepDone: boolean;
};

const rateLimitStateSymbol = Symbol.for("nomads.rateLimit");
const globalState = globalThis as typeof globalThis & {
  [key: symbol]: unknown;
};
const state = (globalState[rateLimitStateSymbol] ??= {
  buckets: new Map<string, Entry>(),
  lastSweep: 0,
  capSweepDone: false,
}) as RateLimitState;

export const RATE_LIMIT_MAX_KEYS = 50_000;
export const RATE_LIMIT_SWEEP_INTERVAL_MS = 60_000;
export const RATE_LIMIT_KEYS = {
  profileUpdate: "profileUpdate",
} as const;

export const RATE_LIMITS = {
  tripCreation: { limit: 10, windowMs: 24 * 60 * 60 * 1_000 },
  mobileAuthExchange: { limit: 10, windowMs: 60 * 1_000 },
  locations: { limit: 60, windowMs: 60 * 1_000 },
  tripSearch: { limit: 120, windowMs: 60 * 1_000 },
  profileUpdate: { limit: 20, windowMs: 60 * 60 * 1_000 },
  usernameAvailability: { limit: 60, windowMs: 60 * 1_000 },
} as const satisfies Record<string, RateLimit>;

export function checkRateLimit(
  key: string,
  limit: RateLimit,
  now = Date.now(),
) {
  const { buckets } = state;
  const keyExists = buckets.has(key);
  const approachingCap = !keyExists && buckets.size + 1 >= RATE_LIMIT_MAX_KEYS;
  if (
    now - state.lastSweep >= RATE_LIMIT_SWEEP_INTERVAL_MS ||
    (approachingCap && !state.capSweepDone)
  ) {
    sweepExpiredEntries(now);
  }
  const entry = buckets.get(key);
  if (!entry || entry.expiresAt <= now) {
    if (entry) buckets.delete(key);
    if (buckets.size >= RATE_LIMIT_MAX_KEYS) {
      while (buckets.size >= RATE_LIMIT_MAX_KEYS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }
    }
    buckets.set(key, { count: 1, expiresAt: now + limit.windowMs });
    if (buckets.size >= RATE_LIMIT_MAX_KEYS) state.capSweepDone = true;
    return { allowed: true, retryAfter: 0 };
  }
  if (entry.count >= limit.limit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((entry.expiresAt - now) / 1_000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfter: 0 };
}

export function resetRateLimitsForTests() {
  state.buckets.clear();
  state.lastSweep = 0;
  state.capSweepDone = false;
}

function sweepExpiredEntries(now: number) {
  const { buckets } = state;
  for (const [entryKey, entry] of buckets) {
    if (entry.expiresAt <= now) buckets.delete(entryKey);
  }
  state.lastSweep = now;
  if (buckets.size < RATE_LIMIT_MAX_KEYS) state.capSweepDone = false;
}

export function trustedClientIp(headers: Headers) {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for");
  const lastForwarded = forwarded?.split(",").at(-1)?.trim();
  return lastForwarded || "unknown";
}

export function rateLimitKey(route: string, identity: string) {
  return `${route}:${identity || "unknown"}`;
}

export function rateLimitResponse(retryAfter: number) {
  return Response.json(
    { message: "Has alcanzado el límite de solicitudes. Inténtalo más tarde." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
