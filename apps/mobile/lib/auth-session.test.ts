import { describe, expect, it, vi } from "vitest";

import {
  createUnauthorizedHandler,
  SESSION_KEY,
  withUnauthorized,
} from "./auth-session";
import { PUSH_TOKEN_KEY } from "./push-constants";

describe("mobile unauthorized handling", () => {
  it("clears the session and push token and signs out after any authenticated 401", async () => {
    const stored = new Set([SESSION_KEY, PUSH_TOKEN_KEY]);
    const signedOut = vi.fn();
    const expiredNotice = vi.fn();
    const handler = createUnauthorizedHandler({
      clearLocalSession: async () => {
        stored.delete(SESSION_KEY);
        stored.delete(PUSH_TOKEN_KEY);
      },
      setSignedOut: signedOut,
      notifySessionExpired: expiredNotice,
    });
    const request = () =>
      Promise.reject(Object.assign(new Error("expired"), { status: 401 }));

    await expect(
      withUnauthorized(request, handler.handle),
    ).rejects.toMatchObject({ status: 401 });

    expect(stored.size).toBe(0);
    expect(signedOut).toHaveBeenCalledOnce();
    expect(expiredNotice).toHaveBeenCalledOnce();
  });

  it.each([
    Object.assign(new Error("server error"), { status: 500 }),
    new TypeError("network unavailable"),
  ])("does not log out for non-401 failures", async (failure) => {
    const signedOut = vi.fn();
    const handler = createUnauthorizedHandler({
      clearLocalSession: vi.fn().mockResolvedValue(undefined),
      setSignedOut: signedOut,
      notifySessionExpired: vi.fn(),
    });

    await expect(
      withUnauthorized(() => Promise.reject(failure), handler.handle),
    ).rejects.toBe(failure);
    expect(signedOut).not.toHaveBeenCalled();
  });

  it("handles simultaneous 401s once", async () => {
    const signedOut = vi.fn();
    const notify = vi.fn();
    const clear = vi.fn(async () => {
      await Promise.resolve();
    });
    const handler = createUnauthorizedHandler({
      clearLocalSession: clear,
      setSignedOut: signedOut,
      notifySessionExpired: notify,
    });

    await Promise.all([handler.handle(), handler.handle(), handler.handle()]);

    expect(clear).toHaveBeenCalledOnce();
    expect(signedOut).toHaveBeenCalledOnce();
    expect(notify).toHaveBeenCalledOnce();
  });
});
