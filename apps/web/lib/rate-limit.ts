export type RateLimit = { limit: number; windowMs: number };

type Entry = { count: number; expiresAt: number };
const buckets = new Map<string, Entry>();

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
  for (const [entryKey, entry] of buckets) {
    if (entry.expiresAt <= now) buckets.delete(entryKey);
  }
  const entry = buckets.get(key);
  if (!entry || entry.expiresAt <= now) {
    buckets.set(key, { count: 1, expiresAt: now + limit.windowMs });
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
  buckets.clear();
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
