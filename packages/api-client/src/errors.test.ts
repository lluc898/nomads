import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "./index";

function clientWithResponse(response: Response) {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
  return createApiClient({ baseUrl: "https://api.example.test", fetcher });
}

describe("API errors", () => {
  it("preserves message, status, and code", async () => {
    const api = clientWithResponse(
      Response.json(
        { message: "No autorizado.", code: "unauthorized" },
        { status: 401 },
      ),
    );

    await expect(api.getMobileProfile("token")).rejects.toMatchObject({
      message: "No autorizado.",
      status: 401,
      code: "unauthorized",
    });
  });

  it.each([
    [500, Response.json({}, { status: 500 })],
    [502, new Response("upstream failure", { status: 502 })],
  ])(
    "uses the fallback message for status %s without a message",
    async (status, response) => {
      const api = clientWithResponse(response);

      await expect(api.getMobileProfile("token")).rejects.toMatchObject({
        message: `La solicitud ha fallado (${status}).`,
        status,
      });
    },
  );

  it("leaves fieldCodes undefined when errors or fieldCodes are malformed", async () => {
    const api = clientWithResponse(
      Response.json(
        {
          message: "Invalid profile",
          errors: "not-an-object",
          fieldCodes: { username: "not-an-array" },
        },
        { status: 400 },
      ),
    );

    await expect(api.getMobileProfile("token")).rejects.toMatchObject({
      status: 400,
      errors: "not-an-object",
      fieldCodes: undefined,
    });
  });
});

describe("schema-validated responses", () => {
  it("accepts a valid trip page", async () => {
    const api = clientWithResponse(
      Response.json({ items: [], nextCursor: null, total: 0 }),
    );

    await expect(api.listTrips()).resolves.toEqual({
      items: [],
      nextCursor: null,
      total: 0,
    });
  });

  it("rejects a malformed trip page", async () => {
    const api = clientWithResponse(
      Response.json({ items: "not-an-array", nextCursor: null, total: 0 }),
    );

    await expect(api.listTrips()).rejects.toThrow();
  });
});
