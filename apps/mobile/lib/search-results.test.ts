import { describe, expect, it } from "vitest";
import type { TripCard } from "@viajeroshub/shared";

import { appendUniqueTrips } from "./search-results";

function trip(id: string) {
  return { id } as TripCard;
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
