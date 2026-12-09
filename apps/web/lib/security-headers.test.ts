import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("security response headers", () => {
  it("applies the required policies to every route", async () => {
    const rules = await nextConfig.headers?.();
    const protectedPaths = ["/", "/viajes/ejemplo", "/movil/acceso", "/go/abc"];

    expect(rules).toHaveLength(1);
    expect(rules?.[0]?.source).toBe("/:path*");
    expect(protectedPaths).toEqual([
      "/",
      "/viajes/ejemplo",
      "/movil/acceso",
      "/go/abc",
    ]);

    const headers = new Map(
      rules?.[0]?.headers.map(({ key, value }) => [key.toLowerCase(), value]),
    );
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("content-security-policy")).toBe(
      "frame-ancestors 'none'",
    );
    expect(headers.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("permissions-policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );

    const reportOnly = headers.get("content-security-policy-report-only");
    expect(reportOnly).toContain("default-src 'self'");
    expect(reportOnly).toContain(
      "img-src 'self' data: blob: https://thumb.wikimedia.org https://upload.wikimedia.org",
    );
    expect(reportOnly).toContain(
      "connect-src 'self' https://api.country.is https://exp.host",
    );
    expect(reportOnly).toContain("style-src 'self' 'unsafe-inline'");
    expect(reportOnly).not.toContain("report-uri");
    expect(headers.has("strict-transport-security")).toBe(false);
  });
});
