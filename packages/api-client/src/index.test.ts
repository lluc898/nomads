import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "./index";

function clientWithResponse(response: Response) {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
  return {
    api: createApiClient({ baseUrl: "https://api.example.test", fetcher }),
    fetcher,
  };
}

describe("checkUsernameAvailability", () => {
  it.each([true, false])(
    "returns %s from a valid response",
    async (available) => {
      const { api, fetcher } = clientWithResponse(
        Response.json({ available, valid: true }),
      );

      await expect(api.checkUsernameAvailability("ana.bosch")).resolves.toBe(
        available,
      );
      expect(fetcher).toHaveBeenCalledWith(
        "https://api.example.test/usernames/ana.bosch/availability",
        { signal: undefined },
      );
    },
  );

  it.each([429, 500])("throws an error with status %s", async (status) => {
    const { api } = clientWithResponse(
      Response.json({ message: "Error", code: "rate_limited" }, { status }),
    );

    await expect(api.checkUsernameAvailability("ana")).rejects.toMatchObject({
      status,
      code: "rate_limited",
    });
  });

  it("forwards the abort signal", async () => {
    const { api, fetcher } = clientWithResponse(
      Response.json({ available: true }),
    );
    const controller = new AbortController();

    await api.checkUsernameAvailability("ana", controller.signal);

    expect(fetcher).toHaveBeenCalledWith(expect.any(String), {
      signal: controller.signal,
    });
  });

  it("rejects malformed successful responses", async () => {
    const { api } = clientWithResponse(Response.json({ available: "yes" }));

    await expect(api.checkUsernameAvailability("ana")).rejects.toThrow();
  });
});

describe("mobile auth exchange response contract", () => {
  it("parses the shared exchange response and returns its token", async () => {
    const { api } = clientWithResponse(
      Response.json({ token: "opaque-token", expiresInDays: 30 }),
    );

    await expect(api.exchangeMobileCode("code", "verifier")).resolves.toBe(
      "opaque-token",
    );
  });

  it("rejects malformed successful responses", async () => {
    const { api } = clientWithResponse(
      Response.json({ token: "opaque-token", expiresInDays: "30" }),
    );

    await expect(api.exchangeMobileCode("code", "verifier")).rejects.toThrow();
  });
});

describe("mobile profile field error contract", () => {
  it("preserves stable field codes from API errors", async () => {
    const { api } = clientWithResponse(
      Response.json(
        {
          message: "Ese nombre de usuario ya está ocupado.",
          code: "profile_conflict",
          fieldCodes: { username: ["username_taken"] },
        },
        { status: 409 },
      ),
    );

    await expect(
      api.updateMobileProfile("session-token", new FormData()),
    ).rejects.toMatchObject({
      code: "profile_conflict",
      fieldCodes: { username: ["username_taken"] },
    });
  });
});

describe("trip join review response contract", () => {
  it("parses the shared result schema", async () => {
    const { api } = clientWithResponse(Response.json({ status: "approved" }));

    await expect(
      api.reviewTripJoinRequest("token", "trip", "request", {
        action: "accept",
      }),
    ).resolves.toEqual({ status: "approved" });
  });

  it("rejects malformed successful responses", async () => {
    const { api } = clientWithResponse(Response.json({ status: "pending" }));

    await expect(
      api.reviewTripJoinRequest("token", "trip", "request", {
        action: "accept",
      }),
    ).rejects.toThrow();
  });
});
