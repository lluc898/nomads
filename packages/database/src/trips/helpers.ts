import type { SupportedLocale, TripCard } from "@viajeroshub/shared";
import { eq, type SQL } from "drizzle-orm";

import type { Database } from "../client";
import { InvalidTripLocationError } from "./errors";
import { airports, countries, trips } from "../schema";

type LocationDatabase = Pick<Database, "select">;

export async function resolveLocation(database: LocationDatabase, id: string) {
  const [kind, rawIdentifier] = id.split(":");
  if (kind === "country") {
    const [country] = await database
      .select({ code: countries.code, name: countries.nameEs })
      .from(countries)
      .where(eq(countries.code, rawIdentifier!))
      .limit(1);
    if (!country) throw new InvalidTripLocationError("País no encontrado.");
    return { countryCode: country.code, airportId: null, name: country.name };
  }
  const airportId = Number(rawIdentifier);
  const [airport] = await database
    .select({
      id: airports.id,
      name: airports.name,
      municipality: airports.municipality,
      countryCode: airports.countryCode,
      code: airports.iataCode,
    })
    .from(airports)
    .where(eq(airports.id, airportId))
    .limit(1);
  if (!airport) throw new InvalidTripLocationError("Aeropuerto no encontrado.");
  return {
    countryCode: airport.countryCode,
    airportId: airport.id,
    name: `${airport.municipality ?? airport.name}${airport.code ? ` (${airport.code})` : ""}`,
  };
}

export function addLocationCondition(
  conditions: SQL[],
  value: string | undefined,
  side: "origin" | "destination",
) {
  if (!value) return;
  const [kind, identifier] = value.split(":");
  if (kind === "country" && /^[A-Z]{2}$/.test(identifier ?? ""))
    conditions.push(
      eq(
        side === "origin"
          ? trips.originCountryCode
          : trips.destinationCountryCode,
        identifier!,
      ),
    );
  else if (kind === "airport" && /^\d+$/.test(identifier ?? ""))
    conditions.push(
      eq(
        side === "origin" ? trips.originAirportId : trips.destinationAirportId,
        Number(identifier),
      ),
    );
}

export function locationLabel(
  row: Record<string, unknown>,
  side: "origin" | "destination",
  locale: SupportedLocale,
) {
  const prefix = side === "origin" ? "origin" : "destination";
  const municipality = row[`${prefix}Municipality`] as string | null;
  const airportName = row[`${prefix}AirportName`] as string | null;
  const airportCode = row[`${prefix}AirportCode`] as string | null;
  if (airportName)
    return `${municipality ?? airportName}${airportCode ? ` (${airportCode})` : ""}`;
  const countryCode = row[`${prefix}CountryCode`] as string | null;
  const fallback = (row[`${prefix}CountryNameEs`] ??
    row[`${prefix}CountryName`]) as string;
  return countryCode
    ? (new Intl.DisplayNames([locale], { type: "region" }).of(countryCode) ??
        fallback)
    : fallback;
}

export function creatorLabel(name: string | null, username: string | null) {
  const display = name ?? username ?? "ViajerosHub";
  const initials = display
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return { name: display, initials };
}

export function relativeDate(value: Date, locale: SupportedLocale) {
  const days = Math.round((value.getTime() - Date.now()) / 86_400_000);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    days,
    "day",
  );
}

export function toneFor(id: string): TripCard["tone"] {
  return (["sea", "sunset", "forest"] as const)[id.charCodeAt(0) % 3]!;
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 120);
}
