import { describe, expect, it, vi } from "vitest";
import { travelLocationSchema } from "@viajeroshub/shared";

import { GET } from "@/app/api/locations/route";
import { apiRequest, setupTestWorld } from "@/test/api-helpers";

vi.mock("@/lib/database", () => import("@/test/mocks/database"));

setupTestWorld();

describe("GET /api/locations rate limit", () => {
  it("valida la respuesta de éxito con el contrato compartido", async () => {
    const response = await GET(apiRequest("/api/locations?q=es"));
    expect(response.status).toBe(200);
    expect(
      travelLocationSchema.array().parse(await response.json()).length,
    ).toBeGreaterThan(0);
  });

  it("isolates limits by trusted IP", async () => {
    for (let index = 0; index < 60; index += 1) {
      expect(
        (
          await GET(
            apiRequest("/api/locations?q=es", {
              headers: { "x-real-ip": "198.51.100.10" },
            }),
          )
        ).status,
      ).toBe(200);
    }
    const limited = await GET(
      apiRequest("/api/locations?q=es", {
        headers: { "x-real-ip": "198.51.100.10" },
      }),
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(
      (
        await GET(
          apiRequest("/api/locations?q=es", {
            headers: { "x-real-ip": "198.51.100.11" },
          }),
        )
      ).status,
    ).toBe(200);
  });
});
