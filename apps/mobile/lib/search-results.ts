import type { SupportedLocale, TripCard } from "@viajeroshub/shared";

export const allTripsLabels = {
  es: "Todos los viajes",
  en: "All trips",
  ca: "Tots els viatges",
  fr: "Tous les voyages",
  de: "Alle Reisen",
  it: "Tutti i viaggi",
  pt: "Todas as viagens",
  nl: "Alle reizen",
} satisfies Record<SupportedLocale, string>;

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
