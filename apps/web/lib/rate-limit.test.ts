import { describe, expect, it, beforeEach } from "vitest";

import {
  checkRateLimit,
  RATE_LIMIT_MAX_KEYS,
  resetRateLimitsForTests,
  trustedClientIp,
} from "./rate-limit";

describe("rate limiter", () => {
  beforeEach(resetRateLimitsForTests);

  it("expires windows using the injected clock and removes stale entries", () => {
    const config = { limit: 1, windowMs: 1_000 };
    expect(checkRateLimit("test", config, 1_000).allowed).toBe(true);
    expect(checkRateLimit("test", config, 1_500)).toMatchObject({
      allowed: false,
      retryAfter: 1,
    });
    expect(checkRateLimit("other", config, 2_001).allowed).toBe(true);
    expect(checkRateLimit("test", config, 2_001).allowed).toBe(true);
  });

  it("uses the last forwarded address so a spoofed first value cannot bypass it", () => {
    const first = trustedClientIp(
      new Headers({ "x-forwarded-for": "attacker, proxy, client" }),
    );
    const second = trustedClientIp(
      new Headers({ "x-forwarded-for": "different-spoof, proxy, client" }),
    );
    expect(first).toBe("client");
    expect(second).toBe(first);
    expect(
      trustedClientIp(
        new Headers({
          "x-real-ip": "real",
          "x-forwarded-for": "spoof, client",
        }),
      ),
    ).toBe("real");
  });

  it("caps stored keys and evicts the oldest insertion when the cap is reached", () => {
    const config = { limit: 1, windowMs: 100_000 };
    for (let index = 0; index < RATE_LIMIT_MAX_KEYS; index += 1) {
      expect(checkRateLimit(`key-${index}`, config, 10_000).allowed).toBe(true);
    }
    expect(checkRateLimit("new-key", config, 10_000).allowed).toBe(true);
    expect(checkRateLimit("key-0", config, 10_000).allowed).toBe(true);
  });
});
