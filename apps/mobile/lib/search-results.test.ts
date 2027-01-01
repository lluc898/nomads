import { describe, expect, it } from "vitest";
import type { TripCard } from "@viajeroshub/shared";

import {
  appendUniqueTrips,
  beginSearchGeneration,
  runForCurrentGeneration,
} from "./search-results";

function trip(id: string) {
  return { id } as TripCard;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("appendUniqueTrips", () => {
  it("appends only new trips, preserving the existing and page order", () => {
    const first = trip("first");
    const second = trip("second");
    const third = trip("third");

    expect(appendUniqueTrips([first, second], [second, third])).toEqual([
      first,
      second,
      third,
    ]);
  });
});

describe("runForCurrentGeneration", () => {
  it("keeps loading while the current page is pending after an old page finishes", async () => {
    const pageA = deferred<string>();
    const pageB = deferred<string>();
    let generation = 0;
    let loadingMore = true;
    const applied: string[] = [];

    const requestA = runForCurrentGeneration({
      getGeneration: () => generation,
      onError: () => applied.push("error A"),
      onFinally: () => {
        loadingMore = false;
      },
      onSuccess: (value) => applied.push(value),
      request: () => pageA.promise,
      requestedGeneration: generation,
    });

    generation += 1;
    loadingMore = true;
    const requestB = runForCurrentGeneration({
      getGeneration: () => generation,
      onError: () => applied.push("error B"),
      onFinally: () => {
        loadingMore = false;
      },
      onSuccess: (value) => applied.push(value),
      request: () => pageB.promise,
      requestedGeneration: generation,
    });

    pageA.resolve("page A");
    await requestA;

    expect(loadingMore).toBe(true);
    expect(applied).toEqual([]);

    pageB.resolve("page B");
    await requestB;

    expect(loadingMore).toBe(false);
    expect(applied).toEqual(["page B"]);
  });

  it("only lets the current failed request report an error and finish loading", async () => {
    const page = deferred<string>();
    let generation = 2;
    let loadingMore = true;
    const errors: unknown[] = [];

    const request = runForCurrentGeneration({
      getGeneration: () => generation,
      onError: (error) => errors.push(error),
      onFinally: () => {
        loadingMore = false;
      },
      onSuccess: () => undefined,
      request: () => page.promise,
      requestedGeneration: generation,
    });

    page.reject(new Error("request failed"));
    await request;

    expect(errors).toHaveLength(1);
    expect(loadingMore).toBe(false);
  });
});

describe("beginSearchGeneration", () => {
  it("resets load-more state while an older page request is still pending", async () => {
    const page = deferred<string>();
    const generation = { current: 0 };
    let loadingMore = true;
    let loadMoreError: string | null = "previous error";

    const request = runForCurrentGeneration({
      getGeneration: () => generation.current,
      onError: () => {
        loadMoreError = "request failed";
      },
      onFinally: () => {
        loadingMore = false;
      },
      onSuccess: () => undefined,
      request: () => page.promise,
      requestedGeneration: generation.current,
    });

    beginSearchGeneration(
      generation,
      (value) => {
        loadingMore = value;
      },
      (error) => {
        loadMoreError = error;
      },
    );

    expect(generation.current).toBe(1);
    expect(loadingMore).toBe(false);
    expect(loadMoreError).toBeNull();

    page.resolve("old page");
    await request;

    expect(loadingMore).toBe(false);
    expect(loadMoreError).toBeNull();
  });
});
