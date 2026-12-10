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
      Response.json({ message: "Error" }, { status }),
    );

    await expect(api.checkUsernameAvailability("ana")).rejects.toMatchObject({
      status,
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
