import { apiErrorResponseSchema } from "@viajeroshub/shared";
import { describe, expect, it } from "vitest";

import { apiError, noStore, unauthorized } from "./responses";

describe("API error responses", () => {
  it("includes a shared error code while preserving status and details", async () => {
    const response = apiError("invalid_filters", 400, {
      errors: { origin: ["Invalid origin"] },
    });

    expect(response.status).toBe(400);
    expect(apiErrorResponseSchema.parse(await response.json())).toMatchObject({
      code: "invalid_filters",
      message: expect.any(String),
      errors: { origin: ["Invalid origin"] },
    });
  });

  it("keeps unauthorized responses as 401 with a recognized code", async () => {
    const response = unauthorized();

    expect(response.status).toBe(401);
    expect(apiErrorResponseSchema.parse(await response.json())).toMatchObject({
      code: "unauthorized",
      message: "No autorizado.",
    });
  });

  it("keeps private no-store cache options", () => {
    expect(noStore()).toEqual({
      headers: { "Cache-Control": "private, no-store" },
    });
  });
});
