import type { SupportedLocale } from "@viajeroshub/shared";
import { and, asc, eq, getTableColumns, inArray } from "drizzle-orm";

import type { Database } from "../client";
import { tripReturnDateIsPast } from "../trip-date";
import { resolveLocation } from "./helpers";
import { canViewTripContent, getViewerMembership } from "./access";
import {
  countries,
  tripLinks,
  tripParticipants,
  trips,
  users,
} from "../schema";

export async function hasViewableTripWithSlug(
  database: Database,
  slug: string,
) {
  const [trip] = await database
    .select({ id: trips.id })
    .from(trips)
    .where(
      and(
        eq(trips.slug, slug),
        inArray(trips.status, ["published", "archived"]),
      ),
    )
    .limit(1);

  return Boolean(trip);
}

export async function getTripDetail(
  database: Database,
  slug: string,
  locale: SupportedLocale = "es",
  viewerUserId?: string | null,
) {
  const [trip] = await database
    .select({
      ...getTableColumns(trips),
      returnDateIsPast: tripReturnDateIsPast(trips.returnDate),
    })
    .from(trips)
    .where(eq(trips.slug, slug))
    .limit(1);
  if (!trip || !["published", "archived"].includes(trip.status)) return null;
  const [
    destinationCountryImage,
    creator,
    origin,
    destination,
    { status: viewerMembershipStatus, joinAvailableAt: viewerJoinAvailableAt },
    members,
  ] = await Promise.all([
    (async () => {
      if (!trip.destinationCountryCode) return undefined;
      const [image] = await database
        .select({
          url: countries.heroImageUrl,
          sourceUrl: countries.heroImageSourceUrl,
          author: countries.heroImageAuthor,
          license: countries.heroImageLicense,
          licenseUrl: countries.heroImageLicenseUrl,
          alt: countries.heroImageAlt,
        })
        .from(countries)
        .where(eq(countries.code, trip.destinationCountryCode))
        .limit(1);
      return image;
    })(),
    (async () => {
      const [creator] = await database
        .select({
          id: users.id,
          name: users.name,
          username: users.username,
          image: users.image,
        })
        .from(users)
        .where(eq(users.id, trip.creatorId))
        .limit(1);
      return creator;
    })(),
    resolveLocation(
      database,
      trip.originAirportId
        ? `airport:${trip.originAirportId}`
        : `country:${trip.originCountryCode}`,
    ),
    resolveLocation(
      database,
      trip.destinationAirportId
        ? `airport:${trip.destinationAirportId}`
        : `country:${trip.destinationCountryCode}`,
    ),
    getViewerMembership(database, trip, viewerUserId),
    // Al finalizar un viaje sus integrantes pasan de `approved` a `expired`.
    database
      .select({
        userId: users.id,
        name: users.name,
        username: users.username,
        image: users.image,
      })
      .from(tripParticipants)
      .innerJoin(users, eq(users.id, tripParticipants.userId))
      .where(
        and(
          eq(tripParticipants.tripId, trip.id),
          inArray(
            tripParticipants.status,
            trip.status === "archived" ? ["approved", "expired"] : ["approved"],
          ),
        ),
      )
      .orderBy(asc(tripParticipants.requestedAt)),
  ]);
  const canViewPrivateContent = canViewTripContent(
    trip.visibility,
    viewerMembershipStatus,
  );

  const [links, pendingRequests] = await Promise.all([
    canViewPrivateContent
      ? database
          .select({
            id: tripLinks.id,
            name: tripLinks.name,
            type: tripLinks.type,
            originalUrl: tripLinks.originalUrl,
            affiliateUrl: tripLinks.affiliateUrl,
          })
          .from(tripLinks)
          .where(eq(tripLinks.tripId, trip.id))
          .orderBy(asc(tripLinks.position))
      : Promise.resolve([]),
    viewerMembershipStatus === "owner"
      ? database
          .select({
            id: tripParticipants.id,
            userId: users.id,
            name: users.name,
            username: users.username,
            image: users.image,
            requestedAt: tripParticipants.requestedAt,
          })
          .from(tripParticipants)
          .innerJoin(users, eq(users.id, tripParticipants.userId))
          .where(
            and(
              eq(tripParticipants.tripId, trip.id),
              eq(tripParticipants.status, "pending"),
            ),
          )
          .orderBy(asc(tripParticipants.requestedAt))
      : Promise.resolve([]),
  ]);
  const displayNames = new Intl.DisplayNames([locale], { type: "region" });
  const localized = (location: Awaited<ReturnType<typeof resolveLocation>>) =>
    location.airportId
      ? location.name
      : (displayNames.of(location.countryCode) ?? location.name);
  return {
    ...trip,
    returnDateIsPast: trip.returnDateIsPast ?? false,
    description: canViewPrivateContent ? trip.description : "",
    budget:
      canViewPrivateContent && trip.budget !== null
        ? Number(trip.budget)
        : null,
    origin: localized(origin),
    destination: localized(destination),
    destinationImage:
      destinationCountryImage?.url &&
      destinationCountryImage.sourceUrl &&
      destinationCountryImage.author &&
      destinationCountryImage.license
        ? {
            url: destinationCountryImage.url,
            sourceUrl: destinationCountryImage.sourceUrl,
            author: destinationCountryImage.author,
            license: destinationCountryImage.license,
            licenseUrl: destinationCountryImage.licenseUrl,
            alt:
              destinationCountryImage.alt ??
              `Paisaje de ${localized(destination)}`,
          }
        : null,
    creator,
    links,
    viewerMembershipStatus,
    viewerJoinAvailableAt,
    canViewPrivateContent,
    availablePlaces:
      trip.maxParticipants === null
        ? null
        : Math.max(trip.maxParticipants - 1 - members.length, 0),
    isFull:
      trip.maxParticipants !== null &&
      1 + members.length >= trip.maxParticipants,
    participants: canViewPrivateContent
      ? [
          ...(creator
            ? [
                {
                  userId: creator.id,
                  name: creator.name,
                  username: creator.username,
                  image: creator.image,
                  role: "owner" as const,
                },
              ]
            : []),
          ...members.map((participant) => ({
            ...participant,
            role: "participant" as const,
          })),
        ]
      : [],
    pendingRequests: pendingRequests.map((request) => ({
      ...request,
      requestedAt: request.requestedAt.toISOString(),
    })),
  };
}
