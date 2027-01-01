import { describe, expect, it } from "vitest";
import type { TripCard } from "@viajeroshub/shared";

import {
  appendUniqueTrips,
  beginSearchGeneration,
  canLoadMore,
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
  it.each(["old-first", "new-first"] as const)(
    "blocks stale pagination and keeps the new page when responses finish %s",
    async (responseOrder) => {
      const oldPage = deferred<{
        items: TripCard[];
        nextCursor: string | null;
      }>();
      const newFirstPage = deferred<{
        items: TripCard[];
        nextCursor: string | null;
      }>();
      const generation = { current: 0 };
      const state: {
        trips: TripCard[];
        nextCursor: string | null;
        loadingMore: boolean;
        loadMoreError: string | null;
      } = {
        trips: [trip("old first page")],
        nextCursor: "old cursor",
        loadingMore: true,
        loadMoreError: "previous error" as string | null,
      };

      const oldLoadMore = runForCurrentGeneration({
        getGeneration: () => generation.current,
        onError: () => {
          state.loadMoreError = "old request failed";
        },
        onFinally: () => {
          state.loadingMore = false;
        },
        onSuccess: (page) => {
          state.trips = appendUniqueTrips(state.trips, page.items);
          state.nextCursor = page.nextCursor;
        },
        request: () => oldPage.promise,
        requestedGeneration: generation.current,
      });

      beginSearchGeneration(
        generation,
        (value) => {
          state.loadingMore = value;
        },
        (error) => {
          state.loadMoreError = error;
        },
        (cursor) => {
          state.nextCursor = cursor;
        },
      );

      expect(state.loadingMore).toBe(false);
      expect(state.loadMoreError).toBeNull();
      expect(state.nextCursor).toBeNull();

      const newSearch = runForCurrentGeneration({
        getGeneration: () => generation.current,
        onError: () => undefined,
        onFinally: () => undefined,
        onSuccess: (page) => {
          state.trips = page.items;
          state.nextCursor = page.nextCursor;
        },
        request: () => newFirstPage.promise,
        requestedGeneration: generation.current,
      });

      const resolveOldPage = async () => {
        oldPage.resolve({ items: [trip("old second page")], nextCursor: null });
        await oldLoadMore;
      };
      const resolveNewPage = async () => {
        newFirstPage.resolve({
          items: [trip("new first page")],
          nextCursor: "new cursor",
        });
        await newSearch;
      };

      if (responseOrder === "new-first") {
        await resolveNewPage();
        await resolveOldPage();
      } else {
        await resolveOldPage();
        await resolveNewPage();
      }

      expect(state.trips.map((item) => item.id)).toEqual(["new first page"]);
      expect(state.nextCursor).toBe("new cursor");
      expect(state.loadingMore).toBe(false);
      expect(state.loadMoreError).toBeNull();
    },
  );
});

describe("canLoadMore", () => {
  it.each([
    { loading: true, refreshing: false },
    { loading: false, refreshing: true },
  ])("blocks pagination during a refresh or first-page load", (state) => {
    expect(
      canLoadMore({
        hasSearch: true,
        loading: state.loading,
        loadingMore: false,
        nextCursor: "stale cursor",
        refreshing: state.refreshing,
      }),
    ).toBe(false);
  });

  it("allows pagination after the new page supplies a cursor", () => {
    expect(
      canLoadMore({
        hasSearch: true,
        loading: false,
        loadingMore: false,
        nextCursor: "new cursor",
        refreshing: false,
      }),
    ).toBe(true);
  });
});
