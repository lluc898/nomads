import { and, count, eq, gte, sql } from "drizzle-orm";
import type { CreateTripInput } from "@viajeroshub/shared";

import type { Database } from "../client";
import {
  TripAlreadyArchivedError,
  TripCreationError,
  TripCreationRateLimitError,
  TripNotFoundError,
  TripOwnerRequiredError,
} from "./errors";
import { resolveLocation, slugify } from "./helpers";
import {
  affiliateClicks,
  conversations,
  tripLinks,
  tripParticipants,
  trips,
} from "../schema";

export async function archiveTrip(
  database: Database,
  slug: string,
  userId: string,
) {
  return database.transaction(async (transaction) => {
    const [trip] = await transaction
      .select({
        id: trips.id,
        creatorId: trips.creatorId,
        status: trips.status,
      })
      .from(trips)
      .where(eq(trips.slug, slug))
      .for("update")
      .limit(1);
    if (!trip) throw new TripNotFoundError("Viaje no encontrado.");
    if (trip.creatorId !== userId) {
      throw new TripOwnerRequiredError(
        "Solo el creador puede finalizar el viaje.",
      );
    }
    if (trip.status === "archived") {
      throw new TripAlreadyArchivedError("El viaje ya está expirado.");
    }
    if (trip.status !== "published") {
      throw new TripNotFoundError("Viaje no encontrado.");
    }

    await transaction
      .update(trips)
      .set({ status: "archived", updatedAt: new Date() })
      .where(eq(trips.id, trip.id));
    // Solo quien era integrante pasa a `expired`, que conserva el acceso. Las
    // solicitudes sin responder quedan rechazadas.
    for (const [from, to] of [
      ["approved", "expired"],
      ["pending", "rejected"],
    ] as const) {
      await transaction
        .update(tripParticipants)
        .set({ status: to, respondedAt: new Date(), respondedBy: userId })
        .where(
          and(
            eq(tripParticipants.tripId, trip.id),
            eq(tripParticipants.status, from),
          ),
        );
    }
    return { status: "archived" as const };
  });
}

export async function getTripLinkForRedirect(
  database: Database,
  linkId: string,
) {
  const [result] = await database
    .select({
      affiliateUrl: tripLinks.affiliateUrl,
      originalUrl: tripLinks.originalUrl,
      visibility: trips.visibility,
      creatorId: trips.creatorId,
      status: trips.status,
      tripId: trips.id,
    })
    .from(tripLinks)
    .innerJoin(trips, eq(trips.id, tripLinks.tripId))
    .where(eq(tripLinks.id, linkId))
    .limit(1);
  return result
    ? { ...result, url: result.affiliateUrl ?? result.originalUrl }
    : null;
}

type ViewerMembership =
  "owner" | "none" | (typeof tripParticipants.$inferSelect)["status"];

/**
 * Única regla de acceso al contenido de un viaje (enlaces, descripción,
 * presupuesto, integrantes): lo usan la ficha, la API y /go. Un viaje privado
 * solo lo ven su creador y quienes participan o participaron: `approved` y
 * `expired` (al finalizar el viaje los integrantes pasan de uno a otro).
 */

export async function recordAffiliateClick(
  database: Database,
  input: {
    linkId: string;
    userId?: string | null;
    userAgent?: string | null;
    ipHash?: string | null;
  },
) {
  await database.insert(affiliateClicks).values({
    tripLinkId: input.linkId,
    userId: input.userId ?? null,
    userAgent: input.userAgent?.slice(0, 512) ?? null,
    ipHash: input.ipHash ?? null,
  });
}

export async function createPublishedTrip(
  database: Database,
  creatorId: string,
  input: CreateTripInput,
  options: { maxPerDay?: number } = {},
) {
  return database.transaction(async (transaction) => {
    if (options.maxPerDay !== undefined) {
      await transaction.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${creatorId}, 1))`,
      );
      const [quota] = await transaction
        .select({
          count: count(),
          retryAfter: sql<number>`greatest(1, ceil(extract(epoch from (min(${trips.createdAt}) + interval '24 hours' - now()))))::int`,
        })
        .from(trips)
        .where(
          and(
            eq(trips.creatorId, creatorId),
            gte(trips.createdAt, sql`now() - interval '24 hours'`),
          ),
        );
      if ((quota?.count ?? 0) >= options.maxPerDay) {
        throw new TripCreationRateLimitError(quota?.retryAfter ?? 1);
      }
    }
    const origin = await resolveLocation(transaction, input.origin);
    const destination = await resolveLocation(transaction, input.destination);
    const suffix = crypto.randomUUID().slice(0, 8);
    const slug = `${slugify(destination.name)}-${suffix}`;
    const [trip] = await transaction
      .insert(trips)
      .values({
        creatorId,
        title: `Viaje a ${destination.name}`,
        slug,
        originCountryCode: origin.countryCode,
        originAirportId: origin.airportId,
        destinationCountryCode: destination.countryCode,
        destinationAirportId: destination.airportId,
        departureDate: input.departureDate,
        returnDate: input.returnDate,
        visibility: input.visibility,
        status: "published",
        maxParticipants: input.maxParticipants,
        budget: input.budget?.toFixed(2) ?? null,
        description: input.description,
      })
      .returning({ id: trips.id, slug: trips.slug });

    if (!trip) throw new TripCreationError("No se ha podido crear el viaje.");
    await transaction.insert(conversations).values({ tripId: trip.id });
    if (input.links.length) {
      await transaction.insert(tripLinks).values(
        input.links.map((link, position) => ({
          tripId: trip.id,
          name: link.name,
          type: link.type,
          originalUrl: link.url,
          affiliateUrl: null,
          affiliateStatus: "pending_review" as const,
          position,
        })),
      );
    }
    return trip;
  });
}
