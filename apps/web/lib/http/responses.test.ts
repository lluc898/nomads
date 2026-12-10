import { describe, expect, it } from "vitest";

import { noStore, unauthorized } from "./responses";

describe("shared HTTP responses", () => {
  it("returns the standard unauthorized response", async () => {
    const response = unauthorized();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "No autorizado." });
  });

  it("returns private no-store cache options", () => {
    expect(noStore()).toEqual({
      headers: { "Cache-Control": "private, no-store" },
    });
  });
});
