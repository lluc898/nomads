import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth } = vi.hoisted(() => ({
  auth: vi.fn<() => Promise<{ user: { id: string } } | null>>(),
}));

vi.mock("@/auth", () => ({ auth }));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();

  return {
    ...actual,
    cache: <Arguments extends unknown[], Result>(
      fn: (...args: Arguments) => Result,
    ) => {
      const values = new Map<string, Result>();

      return (...args: Arguments) => {
        const key = JSON.stringify(args);
        if (!values.has(key)) values.set(key, fn(...args));
        return values.get(key)!;
      };
    },
  };
});

vi.mock("server-only", () => ({}));

import { getSession } from "@/lib/auth/session";

describe("getSession", () => {
  beforeEach(() => {
    auth.mockReset();
  });

  it("resolves auth once for repeated calls in the same cache scope", async () => {
    const session = { user: { id: "user-1" } };
    auth.mockResolvedValue(session);

    await Promise.all([auth(), auth()]);
    const lookupsBeforeMemoization = auth.mock.calls.length;
    auth.mockClear();

    const [first, second] = await Promise.all([getSession(), getSession()]);
    const lookupsAfterMemoization = auth.mock.calls.length;

    expect(first).toBe(session);
    expect(second).toBe(session);
    expect(lookupsBeforeMemoization).toBe(2);
    expect(lookupsAfterMemoization).toBe(1);
  });
});
