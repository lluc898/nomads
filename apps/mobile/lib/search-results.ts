import type { TripCard } from "@viajeroshub/shared";

export function appendUniqueTrips(
  current: TripCard[],
  nextPage: TripCard[],
): TripCard[] {
  const knownIds = new Set(current.map((trip) => trip.id));
  return [
    ...current,
    ...nextPage.filter((trip) => {
      if (knownIds.has(trip.id)) return false;
      knownIds.add(trip.id);
      return true;
    }),
  ];
}
