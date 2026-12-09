import { afterEach, describe, expect, it, vi } from "vitest";

import { startSseReconnect } from "./sse-reconnect";

const failure = (status?: number) =>
  Object.assign(new Error("stream failed"), status ? { status } : {});

describe("SSE reconnect", () => {
  afterEach(() => vi.useRealTimers());

  it("stops retries and invokes unauthorized handling for 401", async () => {
    vi.useFakeTimers();
    const unauthorized = vi.fn(async () => undefined);
    const connect = vi.fn(async () => {
      throw failure(401);
    });
    const stop = startSseReconnect({
      connect,
      signal: new AbortController().signal,
      onUnauthorized: unauthorized,
    });
    await vi.waitFor(() => expect(unauthorized).toHaveBeenCalledOnce());
    await vi.advanceTimersByTimeAsync(120_000);

    expect(connect).toHaveBeenCalledOnce();
    stop();
  });

  it("backs off exponentially to 60 seconds and resets after connection", async () => {
    vi.useFakeTimers();
    const delays: number[] = [];
    const connect = vi.fn(async (onConnected: () => void) => {
      delays.push(Date.now());
      if (delays.length === 9) onConnected();
      throw failure(500);
    });
    const stop = startSseReconnect({
      connect,
      signal: new AbortController().signal,
      onUnauthorized: vi.fn(async () => undefined),
    });
    for (const delay of [
      3_000, 6_000, 12_000, 24_000, 48_000, 60_000, 60_000, 60_000, 3_000,
    ]) {
      await vi.advanceTimersByTimeAsync(delay);
      await Promise.resolve();
    }
    expect(delays.slice(1).map((time, index) => time - delays[index]!)).toEqual(
      [3_000, 6_000, 12_000, 24_000, 48_000, 60_000, 60_000, 60_000, 3_000],
    );
    expect(connect).toHaveBeenCalledTimes(10);
    stop();
  });

  it("clears a scheduled reconnect when aborted or unmounted", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const connect = vi.fn(async () => {
      throw failure();
    });
    const stop = startSseReconnect({
      connect,
      signal: controller.signal,
      onUnauthorized: vi.fn(async () => undefined),
    });
    await vi.waitFor(() => expect(vi.getTimerCount()).toBe(1));
    controller.abort();
    stop();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(connect).toHaveBeenCalledOnce();
  });
});
