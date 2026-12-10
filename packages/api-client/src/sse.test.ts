import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "./index";

function controlledStream() {
  let controller: ReadableStreamDefaultController<Uint8Array>;
  let pullCount = 0;
  const pullWaiters: Array<() => void> = [];
  const stream = new ReadableStream<Uint8Array>(
    {
      start(value) {
        controller = value;
      },
      pull() {
        pullCount += 1;
        pullWaiters.shift()?.();
      },
    },
    { highWaterMark: 0 },
  );

  return {
    stream,
    enqueue(value: string) {
      controller.enqueue(new TextEncoder().encode(value));
    },
    close() {
      controller.close();
    },
    error(error: unknown) {
      controller.error(error);
    },
    async waitForPull(target: number) {
      while (pullCount < target) {
        await new Promise<void>((resolve) => pullWaiters.push(resolve));
      }
    },
  };
}

function apiWithResponse(response: Response) {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
  return {
    api: createApiClient({ baseUrl: "https://api.example.test", fetcher }),
    fetcher,
  };
}

describe("subscribeTripChat", () => {
  it("parses an event split across chunks only after its delimiter arrives", async () => {
    const body = controlledStream();
    const { api } = apiWithResponse(new Response(body.stream));
    const onMessages = vi.fn();
    let markConnected = () => {};
    const connected = new Promise<void>((resolve) => {
      markConnected = resolve;
    });
    const done = api.subscribeTripChat(
      "session-token",
      "viaje / ñ",
      onMessages,
      new AbortController().signal,
      markConnected,
    );

    await connected;
    await body.waitForPull(1);
    body.enqueue("event: mess");
    await body.waitForPull(2);
    expect(onMessages).not.toHaveBeenCalled();

    body.enqueue("ages\ndata: {}\n\n");
    body.close();
    await done;

    expect(onMessages).toHaveBeenCalledTimes(1);
  });

  it("handles multiple events in one chunk and ignores other events and comments", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            "event: messages\ndata: one\n\nevent: ping\n\n: keepalive\n\nevent: messages\ndata: two\n\n",
          ),
        );
        controller.close();
      },
    });
    const { api } = apiWithResponse(new Response(body));
    const onMessages = vi.fn();

    await api.subscribeTripChat(
      "token",
      "trip",
      onMessages,
      new AbortController().signal,
    );

    expect(onMessages).toHaveBeenCalledTimes(2);
  });

  it("ignores an event without a terminating blank line", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode("event: messages\ndata: last"),
        );
        controller.close();
      },
    });
    const { api } = apiWithResponse(new Response(body));
    const onMessages = vi.fn();

    await api.subscribeTripChat(
      "token",
      "trip",
      onMessages,
      new AbortController().signal,
    );

    expect(onMessages).not.toHaveBeenCalled();
  });

  it("calls onConnected after an ok response and rejects when its body is null", async () => {
    const connected = vi.fn();
    const emptyBody = apiWithResponse(new Response(null));

    await expect(
      emptyBody.api.subscribeTripChat(
        "token",
        "trip",
        vi.fn(),
        new AbortController().signal,
        connected,
      ),
    ).rejects.toThrow("El chat en tiempo real no está disponible.");
    expect(connected).not.toHaveBeenCalled();

    const body = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });
    const withBody = apiWithResponse(new Response(body));

    await withBody.api.subscribeTripChat(
      "token",
      "trip",
      vi.fn(),
      new AbortController().signal,
      connected,
    );
    expect(connected).toHaveBeenCalledOnce();
  });

  it("sends the bearer token and encodes the trip slug", async () => {
    const abort = new AbortController();
    const body = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });
    const { api, fetcher } = apiWithResponse(new Response(body));

    await api.subscribeTripChat(
      "session-token",
      "viaje / ñ",
      vi.fn(),
      abort.signal,
    );

    expect(fetcher).toHaveBeenCalledWith(
      "https://api.example.test/trips/viaje%20%2F%20%C3%B1/messages/stream",
      {
        headers: { Authorization: "Bearer session-token" },
        signal: abort.signal,
      },
    );
  });

  it("stops reading chunks when onMessages aborts the signal", async () => {
    const abort = new AbortController();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode("event: messages\ndata: first\n\n"),
        );
        controller.enqueue(
          new TextEncoder().encode("event: messages\ndata: second\n\n"),
        );
        controller.close();
      },
    });
    const { api } = apiWithResponse(new Response(body));
    const onMessages = vi.fn(() => {
      if (onMessages.mock.calls.length === 1) abort.abort();
    });

    await api.subscribeTripChat("token", "trip", onMessages, abort.signal);

    expect(onMessages).toHaveBeenCalledOnce();
  });

  it("rejects when abort errors a pending stream read", async () => {
    const body = controlledStream();
    const abort = new AbortController();
    abort.signal.addEventListener(
      "abort",
      () => body.error(new DOMException("Aborted", "AbortError")),
      { once: true },
    );
    const { api } = apiWithResponse(new Response(body.stream));
    const done = api.subscribeTripChat("token", "trip", vi.fn(), abort.signal);

    await body.waitForPull(1);
    abort.abort();

    await expect(done).rejects.toMatchObject({ name: "AbortError" });
  });

  // The parser currently only splits on LF; CRLF support needs a production fix.
  it.todo("supports CRLF-delimited events");

  it("rejects non-ok responses without marking the stream connected", async () => {
    const { api } = apiWithResponse(
      Response.json(
        { message: "No autorizado", code: "unauthorized" },
        { status: 401 },
      ),
    );
    const connected = vi.fn();

    await expect(
      api.subscribeTripChat(
        "token",
        "trip",
        vi.fn(),
        new AbortController().signal,
        connected,
      ),
    ).rejects.toMatchObject({ status: 401 });
    expect(connected).not.toHaveBeenCalled();
  });
});

describe("subscribeNotifications", () => {
  it("parses split events and multiple events per chunk", async () => {
    const body = controlledStream();
    const { api } = apiWithResponse(new Response(body.stream));
    const onNotifications = vi.fn();
    const done = api.subscribeNotifications(
      "token",
      onNotifications,
      new AbortController().signal,
    );

    await body.waitForPull(1);
    body.enqueue("event: notifi");
    await body.waitForPull(2);
    expect(onNotifications).not.toHaveBeenCalled();

    body.enqueue(
      "cations\ndata: one\n\nevent: notifications\ndata: two\n\nevent: ping\n\n: keepalive\n\n",
    );
    body.close();
    await done;

    expect(onNotifications).toHaveBeenCalledTimes(2);
  });
});
