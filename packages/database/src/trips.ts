import {
  formatDateRange,
  isoDateSchema,
  isoMonthSchema,
  type CreateTripInput,
  type SupportedLocale,
  type TripCard,
  type TripCardPage,
  type TripFilters,
} from "@viajeroshub/shared";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  lt,
  lte,
  inArray,
  isNotNull,
  isNull,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { Database } from "./client";
import { tripReturnDateIsPast } from "./trip-date";
import {
  affiliateClicks,
  airports,
  conversations,
  countries,
  messages,
  tripLinks,
  tripParticipants,
  trips,
  users,
} from "./schema";

export class InvalidTripLocationError extends Error {}
export class TripCreationRateLimitError extends Error {
  constructor(public readonly retryAfter: number) {
    super("Se ha alcanzado el límite diario de creación de viajes.");
  }
}
export class TripNotFoundError extends Error {}
export class TripOwnerCannotJoinError extends Error {}
export class TripUnavailableError extends Error {}
export class TripFullError extends Error {}
export class TripJoinCooldownError extends Error {}
export class TripJoinRequestNotFoundError extends Error {}
export class TripOwnerRequiredError extends Error {}
export class TripAlreadyArchivedError extends Error {}
export class TripParticipantRequiredError extends Error {}
export class TripOwnerCannotLeaveError extends Error {}

// Rejoin and rejected-request cooldowns, plus the per-user hourly join/request quota.
const TRIP_JOIN_LEAVE_COOLDOWN_HOURS = 1;
const TRIP_JOIN_REJECTION_COOLDOWN_DAYS = 7;
const MAX_TRIP_JOINS_PER_USER_PER_HOUR = 10;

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

export async function leaveTrip(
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
      .where(
        and(
          eq(trips.slug, slug),
          inArray(trips.status, ["published", "archived"]),
        ),
      )
      .for("update")
      .limit(1);
    if (!trip) throw new TripNotFoundError("Viaje no encontrado.");
    if (trip.creatorId === userId) {
      throw new TripOwnerCannotLeaveError(
        "El creador no puede abandonar su propio viaje.",
      );
    }
    const [participant] = await transaction
      .select({ id: tripParticipants.id })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.tripId, trip.id),
          eq(tripParticipants.userId, userId),
          eq(tripParticipants.status, "approved"),
        ),
      )
      .for("update")
      .limit(1);
    if (!participant) {
      throw new TripParticipantRequiredError(
        "Solo un integrante puede abandonar el viaje.",
      );
    }
    await transaction
      .update(tripParticipants)
      // Mismo reloj que `messages.createdAt`: marca hasta dónde llega su historial.
      .set({ status: "left", respondedAt: sql`now()`, respondedBy: userId })
      .where(eq(tripParticipants.id, participant.id));
    await createMembershipSystemMessage(transaction, trip.id, userId, "left");
    return { status: "left" as const };
  });
}

export async function joinTrip(
  database: Database,
  slug: string,
  userId: string,
) {
  return database.transaction(async (transaction) => {
    const [trip] = await transaction
      .select({
        id: trips.id,
        creatorId: trips.creatorId,
        visibility: trips.visibility,
        maxParticipants: trips.maxParticipants,
        returnDateIsPast: tripReturnDateIsPast(trips.returnDate),
      })
      .from(trips)
      .where(and(eq(trips.slug, slug), eq(trips.status, "published")))
      .for("update")
      .limit(1);
    if (!trip) throw new TripNotFoundError("Viaje no encontrado.");
    if (trip.creatorId === userId) {
      throw new TripOwnerCannotJoinError("Ya eres el creador de este viaje.");
    }

    // Serialize this user's joins across trips so concurrent requests cannot
    // both observe spare capacity in the global hourly quota.
    await transaction.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`,
    );

    const [existing] = await transaction
      .select({
        id: tripParticipants.id,
        status: tripParticipants.status,
        respondedAt: tripParticipants.respondedAt,
      })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.tripId, trip.id),
          eq(tripParticipants.userId, userId),
        ),
      )
      .for("update")
      .limit(1);
    if (existing?.status === "approved" || existing?.status === "pending") {
      return { status: existing.status, created: false };
    }

    if (trip.returnDateIsPast) {
      throw new TripUnavailableError("Este viaje ya ha terminado.");
    }

    if (existing?.status === "left" && existing.respondedAt) {
      const [recentlyLeft] = await transaction
        .select({ id: tripParticipants.id })
        .from(tripParticipants)
        .where(
          and(
            eq(tripParticipants.id, existing.id),
            gte(
              tripParticipants.respondedAt,
              sql`now() - (${TRIP_JOIN_LEAVE_COOLDOWN_HOURS} * interval '1 hour')`,
            ),
          ),
        )
        .limit(1);
      if (recentlyLeft) {
        throw new TripJoinCooldownError(
          "Has abandonado este viaje hace poco. Podrás volver a unirte dentro de una hora.",
        );
      }
    }
    if (existing?.status === "rejected" && existing.respondedAt) {
      const [recentlyRejected] = await transaction
        .select({ id: tripParticipants.id })
        .from(tripParticipants)
        .where(
          and(
            eq(tripParticipants.id, existing.id),
            gte(
              tripParticipants.respondedAt,
              sql`now() - (${TRIP_JOIN_REJECTION_COOLDOWN_DAYS} * interval '1 day')`,
            ),
          ),
        )
        .limit(1);
      if (recentlyRejected) {
        throw new TripJoinCooldownError(
          "Tu solicitud para unirte se rechazó hace poco. Podrás volver a solicitarlo dentro de 7 días.",
        );
      }
    }

    const [recentJoins] = await transaction
      .select({ total: count() })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.userId, userId),
          gte(
            tripParticipants.requestedAt,
            sql`now() - (${TRIP_JOIN_LEAVE_COOLDOWN_HOURS} * interval '1 hour')`,
          ),
        ),
      );
    if ((recentJoins?.total ?? 0) >= MAX_TRIP_JOINS_PER_USER_PER_HOUR) {
      throw new TripJoinCooldownError(
        "Has alcanzado el límite de 10 solicitudes para unirte por hora. Inténtalo de nuevo más tarde.",
      );
    }

    await assertTripHasCapacity(transaction, trip.id, trip.maxParticipants);
    const status = trip.visibility === "private" ? "pending" : "approved";
    await transaction
      .insert(tripParticipants)
      .values({
        tripId: trip.id,
        userId,
        status,
        respondedAt: status === "approved" ? sql`now()` : null,
        respondedBy: status === "approved" ? trip.creatorId : null,
      })
      .onConflictDoUpdate({
        target: [tripParticipants.tripId, tripParticipants.userId],
        set: {
          status,
          requestedAt: sql`now()`,
          respondedAt: status === "approved" ? sql`now()` : null,
          respondedBy: status === "approved" ? trip.creatorId : null,
        },
      });
    if (status === "approved") {
      await createMembershipSystemMessage(
        transaction,
        trip.id,
        userId,
        "joined",
      );
    }
    return { status, created: true };
  });
}

export async function reviewTripJoinRequest(
  database: Database,
  input: {
    slug: string;
    requestId: string;
    reviewerId: string;
    action: "accept" | "reject";
  },
) {
  return database.transaction(async (transaction) => {
    const [trip] = await transaction
      .select({
        id: trips.id,
        creatorId: trips.creatorId,
        maxParticipants: trips.maxParticipants,
        returnDateIsPast: tripReturnDateIsPast(trips.returnDate),
      })
      .from(trips)
      .where(and(eq(trips.slug, input.slug), eq(trips.status, "published")))
      .for("update")
      .limit(1);
    if (!trip) throw new TripNotFoundError("Viaje no encontrado.");
    if (trip.creatorId !== input.reviewerId) {
      throw new TripOwnerRequiredError(
        "Solo el creador puede gestionar solicitudes.",
      );
    }
    if (input.action === "accept" && trip.returnDateIsPast) {
      throw new TripUnavailableError("Este viaje ya ha terminado.");
    }
    const [request] = await transaction
      .select({ id: tripParticipants.id, userId: tripParticipants.userId })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.id, input.requestId),
          eq(tripParticipants.tripId, trip.id),
          eq(tripParticipants.status, "pending"),
        ),
      )
      .for("update")
      .limit(1);
    if (!request) {
      throw new TripJoinRequestNotFoundError("Solicitud no encontrada.");
    }
    if (input.action === "accept") {
      await assertTripHasCapacity(transaction, trip.id, trip.maxParticipants);
    }
    const status = input.action === "accept" ? "approved" : "rejected";
    await transaction
      .update(tripParticipants)
      .set({
        status,
        respondedAt: new Date(),
        respondedBy: input.reviewerId,
      })
      .where(eq(tripParticipants.id, request.id));
    if (status === "approved") {
      await createMembershipSystemMessage(
        transaction,
        trip.id,
        request.userId,
        "joined",
      );
    }
    return { status };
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
export function canViewTripContent(
  visibility: "public" | "private",
  membership: ViewerMembership,
) {
  return (
    visibility === "public" ||
    membership === "owner" ||
    membership === "approved" ||
    membership === "expired"
  );
}

async function getViewerMembership(
  database: Database,
  trip: { id: string; creatorId: string },
  userId?: string | null,
): Promise<ViewerMembership> {
  if (!userId) return "none";
  if (userId === trip.creatorId) return "owner";
  const [participant] = await database
    .select({ status: tripParticipants.status })
    .from(tripParticipants)
    .where(
      and(
        eq(tripParticipants.tripId, trip.id),
        eq(tripParticipants.userId, userId),
      ),
    )
    .limit(1);
  return participant?.status ?? "none";
}

export async function canUserAccessTrip(
  database: Database,
  tripId: string,
  userId: string,
) {
  const [trip] = await database
    .select({
      id: trips.id,
      creatorId: trips.creatorId,
      visibility: trips.visibility,
    })
    .from(trips)
    .where(eq(trips.id, tripId))
    .limit(1);
  if (!trip) return false;
  return canViewTripContent(
    trip.visibility,
    await getViewerMembership(database, trip, userId),
  );
}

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

    if (!trip) throw new Error("No se ha podido crear el viaje.");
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

export async function findTripCards(
  database: Database,
  input: {
    origin?: string;
    destination?: string;
    departureDate?: string;
    returnDate?: string;
    flexibleMonth?: string;
    userId?: string;
    locale?: SupportedLocale;
    limit?: number;
    includeInactive?: boolean;
  } = {},
): Promise<TripCard[]> {
  const page = await findTripCardPage(database, input);
  return page.items;
}

export async function findTripCardPage(
  database: Database,
  input: {
    origin?: string;
    destination?: string;
    departureDate?: string;
    returnDate?: string;
    flexibleMonth?: string;
    userId?: string;
    locale?: SupportedLocale;
    limit?: number;
    cursor?: string;
    includeTotal?: boolean;
    includeInactive?: boolean;
  } & TripFilters = {},
): Promise<TripCardPage> {
  const originCountry = alias(countries, "origin_country");
  const destinationCountry = alias(countries, "destination_country");
  const originAirport = alias(airports, "origin_airport");
  const destinationAirport = alias(airports, "destination_airport");
  const baseConditions: SQL[] = [
    input.includeInactive || input.includeExpired
      ? inArray(trips.status, ["published", "archived"])
      : eq(trips.status, "published"),
  ];
  if (!input.userId && !input.includeInactive && !input.includeExpired) {
    baseConditions.push(
      or(
        isNull(trips.returnDate),
        not(tripReturnDateIsPast(trips.returnDate)),
      )!,
    );
  }
  // Al finalizar un viaje sus integrantes pasan de `approved` a `expired`.
  // El agregado se limita a viajes candidatos y a estados que cuentan.
  const hasMemberFilters =
    input.minParticipants !== undefined ||
    input.maxParticipants !== undefined ||
    (input.minAvailableSpots ?? 0) > 0;
  const hasSpecificDestination =
    input.destination !== undefined && input.destination !== "anywhere";
  addNonMemberFilterConditions(baseConditions, input);
  addLocationCondition(baseConditions, input.origin, "origin");
  if (input.destination && input.destination !== "anywhere")
    addLocationCondition(baseConditions, input.destination, "destination");
  const departureDate = input.departureDate;
  const returnDate = input.returnDate;
  const validDateRange =
    departureDate !== undefined &&
    returnDate !== undefined &&
    isoDateSchema.safeParse(departureDate).success &&
    isoDateSchema.safeParse(returnDate).success &&
    returnDate >= departureDate;
  const validMonth = isoMonthSchema.safeParse(input.flexibleMonth).success;
  if (validDateRange) {
    baseConditions.push(lte(trips.departureDate, returnDate));
    baseConditions.push(gte(trips.returnDate, departureDate));
  } else if (validMonth && input.flexibleMonth) {
    const start = `${input.flexibleMonth}-01`;
    const [year = 0, month = 0] = input.flexibleMonth.split("-").map(Number);
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    baseConditions.push(lte(trips.departureDate, end));
    baseConditions.push(gte(trips.returnDate, start));
  }
  if (input.userId) {
    baseConditions.push(
      or(
        eq(trips.creatorId, input.userId),
        sql`exists (
          select 1 from ${tripParticipants}
          where ${tripParticipants.tripId} = ${trips.id}
            and ${tripParticipants.userId} = ${input.userId}
            and ${tripParticipants.status} ${
              input.includeInactive
                ? sql`in ('approved', 'expired')`
                : sql`= 'approved'`
            }
        )`,
      )!,
    );
  }

  const memberCounts =
    hasMemberFilters && !hasSpecificDestination
      ? database
          .select({
            tripId: tripParticipants.tripId,
            approvedCount:
              sql<number>`count(*) filter (where ${tripParticipants.status} = 'approved')::int`.as(
                "approved_count",
              ),
            expiredCount:
              sql<number>`count(*) filter (where ${tripParticipants.status} = 'expired')::int`.as(
                "expired_count",
              ),
          })
          .from(tripParticipants)
          .where(
            and(
              inArray(tripParticipants.status, ["approved", "expired"]),
              inArray(
                tripParticipants.tripId,
                database
                  .select({ id: trips.id })
                  .from(trips)
                  .where(and(...baseConditions)),
              ),
            ),
          )
          .groupBy(tripParticipants.tripId)
          .as("member_counts")
      : null;
  const memberCount = sql<number>`(
    select count(*)::int from ${tripParticipants}
    where ${tripParticipants.tripId} = ${trips.id}
      and (
        ${tripParticipants.status} = 'approved'
        or (${trips.status} = 'archived' and ${tripParticipants.status} = 'expired')
      )
  )`;
  const totalMemberCount = memberCounts
    ? sql<number>`(coalesce(${memberCounts.approvedCount}, 0) + case when ${trips.status} = 'archived' then coalesce(${memberCounts.expiredCount}, 0) else 0 end)`
    : memberCount;
  const pageConditions = [...baseConditions];
  addMemberFilterConditions(pageConditions, input, memberCount);
  const totalConditions = [...baseConditions];
  addMemberFilterConditions(totalConditions, input, totalMemberCount);
  const conditions = pageConditions;
  const cursor = parseTripCursor(input.cursor);
  if (cursor) {
    conditions.push(
      or(
        lt(trips.createdAt, cursor.createdAt),
        and(eq(trips.createdAt, cursor.createdAt), lt(trips.id, cursor.id)),
      )!,
    );
  }

  const limit = Math.min(Math.max(input.limit ?? 12, 1), 30);

  const rowSelection = {
    id: trips.id,
    slug: trips.slug,
    status: trips.status,
    departureDate: trips.departureDate,
    returnDate: trips.returnDate,
    visibility: trips.visibility,
    budget: trips.budget,
    currency: trips.currency,
    maxParticipants: trips.maxParticipants,
    approvedParticipantCount: memberCount,
    createdAt: trips.createdAt,
    creatorName: users.name,
    creatorUsername: users.username,
    originCountryCode: trips.originCountryCode,
    originCountryName: originCountry.name,
    originCountryNameEs: originCountry.nameEs,
    originAirportName: originAirport.name,
    originMunicipality: originAirport.municipality,
    originAirportCode: originAirport.iataCode,
    destinationCountryCode: trips.destinationCountryCode,
    destinationCountryName: destinationCountry.name,
    destinationCountryNameEs: destinationCountry.nameEs,
    destinationImageUrl: destinationCountry.heroImageUrl,
    destinationImageSourceUrl: destinationCountry.heroImageSourceUrl,
    destinationImageAuthor: destinationCountry.heroImageAuthor,
    destinationImageLicense: destinationCountry.heroImageLicense,
    destinationImageLicenseUrl: destinationCountry.heroImageLicenseUrl,
    destinationImageAlt: destinationCountry.heroImageAlt,
    destinationAirportName: destinationAirport.name,
    destinationMunicipality: destinationAirport.municipality,
    destinationAirportCode: destinationAirport.iataCode,
  };
  const rowsBaseQuery = () =>
    database
      .select(rowSelection)
      .from(trips)
      .innerJoin(users, eq(users.id, trips.creatorId))
      .leftJoin(originCountry, eq(originCountry.code, trips.originCountryCode))
      .leftJoin(
        destinationCountry,
        eq(destinationCountry.code, trips.destinationCountryCode),
      )
      .leftJoin(originAirport, eq(originAirport.id, trips.originAirportId))
      .leftJoin(
        destinationAirport,
        eq(destinationAirport.id, trips.destinationAirportId),
      );
  const rows = await rowsBaseQuery()
    .where(and(...conditions))
    .orderBy(desc(trips.createdAt), desc(trips.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const visibleRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = visibleRows.at(-1);
  const nextCursor =
    hasMore && lastRow ? formatTripCursor(lastRow.createdAt, lastRow.id) : null;
  const pageMemberCounts =
    hasMemberFilters && visibleRows.length > 0
      ? await database
          .select({
            tripId: tripParticipants.tripId,
            approvedCount:
              sql<number>`count(*) filter (where ${tripParticipants.status} = 'approved')::int`.as(
                "approved_count",
              ),
            expiredCount:
              sql<number>`count(*) filter (where ${tripParticipants.status} = 'expired')::int`.as(
                "expired_count",
              ),
          })
          .from(tripParticipants)
          .where(
            and(
              inArray(tripParticipants.status, ["approved", "expired"]),
              inArray(
                tripParticipants.tripId,
                visibleRows.map((row) => row.id),
              ),
            ),
          )
          .groupBy(tripParticipants.tripId)
      : null;
  const pageMemberCountById = new Map(
    pageMemberCounts?.map((row) => [row.tripId, row]),
  );
  const totalQuery = database.select({ value: count() }).from(trips).$dynamic();
  if (memberCounts)
    totalQuery.leftJoin(memberCounts, eq(memberCounts.tripId, trips.id));
  const total = input.includeTotal
    ? Number((await totalQuery.where(and(...totalConditions)))[0]?.value ?? 0)
    : null;

  const locale = input.locale ?? "es";
  const items = visibleRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    status: row.status,
    origin: locationLabel(row, "origin", locale),
    destination: locationLabel(row, "destination", locale),
    dateLabel: formatDateRange(row.departureDate!, row.returnDate!, locale),
    // El presupuesto de un viaje privado solo se muestra al filtrar por
    // `userId`, que limita el listado a sus viajes como creador o integrante.
    priceFrom:
      row.budget === null || (row.visibility === "private" && !input.userId)
        ? null
        : Number(row.budget),
    currency: row.currency,
    availablePlaces: (() => {
      const pageMemberCount = pageMemberCountById.get(row.id);
      const memberCount = pageMemberCount
        ? pageMemberCount.approvedCount +
          (row.status === "archived" ? pageMemberCount.expiredCount : 0)
        : Number(row.approvedParticipantCount);
      return row.maxParticipants === null
        ? null
        : Math.max(row.maxParticipants - 1 - memberCount, 0);
    })(),
    visibility: row.visibility,
    tags: [],
    creator: creatorLabel(row.creatorName, row.creatorUsername),
    publishedLabel: relativeDate(row.createdAt, locale),
    tone: toneFor(row.id),
    destinationImage:
      row.destinationImageUrl &&
      row.destinationImageSourceUrl &&
      row.destinationImageAuthor &&
      row.destinationImageLicense
        ? {
            url: row.destinationImageUrl,
            alt:
              row.destinationImageAlt ??
              `Paisaje de ${locationLabel(row, "destination", locale)}`,
            author: row.destinationImageAuthor,
            license: row.destinationImageLicense,
            sourceUrl: row.destinationImageSourceUrl,
            licenseUrl: row.destinationImageLicenseUrl,
          }
        : null,
  }));
  return { items, nextCursor, total };
}

function addNonMemberFilterConditions(
  conditions: SQL[],
  filters: TripFilters & { userId?: string },
) {
  // El importe se compara tal cual, sin convertir divisas.
  if (filters.minBudget !== undefined || filters.maxBudget !== undefined) {
    // Solo entran los presupuestos que quien busca puede ver: si no, filtrar
    // permitiría deducir el de un viaje privado. Con `userId` el listado ya se
    // limita a sus viajes.
    conditions.push(isNotNull(trips.budget));
    if (!filters.userId) conditions.push(eq(trips.visibility, "public"));
    if (filters.minBudget !== undefined)
      conditions.push(sql`${trips.budget} >= ${filters.minBudget}`);
    if (filters.maxBudget !== undefined)
      conditions.push(sql`${trips.budget} <= ${filters.maxBudget}`);
  }
  // Un viaje sin límite (NULL) no entra en un rango de máximo.
  if (filters.unlimitedCapacity) conditions.push(isNull(trips.maxParticipants));
  if (filters.minCapacity !== undefined)
    conditions.push(gte(trips.maxParticipants, filters.minCapacity));
  if (filters.maxCapacity !== undefined)
    conditions.push(lte(trips.maxParticipants, filters.maxCapacity));
}

function addMemberFilterConditions(
  conditions: SQL[],
  filters: TripFilters,
  memberCount: SQL<number>,
) {
  // Quien creó el viaje también es integrante y ocupa plaza.
  if (filters.minParticipants !== undefined)
    conditions.push(sql`1 + ${memberCount} >= ${filters.minParticipants}`);
  if (filters.maxParticipants !== undefined)
    conditions.push(sql`1 + ${memberCount} <= ${filters.maxParticipants}`);
  // Mismo cálculo que las plazas de la tarjeta; sin límite siempre cumple.
  if (filters.minAvailableSpots)
    conditions.push(
      or(
        isNull(trips.maxParticipants),
        sql`${trips.maxParticipants} - 1 - ${memberCount} >= ${filters.minAvailableSpots}`,
      )!,
    );
}

function formatTripCursor(createdAt: Date, id: string) {
  return `${createdAt.toISOString()}|${id}`;
}

function parseTripCursor(value?: string) {
  if (!value) return null;
  const separator = value.lastIndexOf("|");
  if (separator < 1) return null;
  const createdAt = new Date(value.slice(0, separator));
  const id = value.slice(separator + 1);
  if (
    Number.isNaN(createdAt.getTime()) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    )
  )
    return null;
  return { createdAt, id };
}

export async function getTripDetail(
  database: Database,
  slug: string,
  locale: SupportedLocale = "es",
  viewerUserId?: string | null,
) {
  const [trip] = await database
    .select()
    .from(trips)
    .where(eq(trips.slug, slug))
    .limit(1);
  if (!trip || !["published", "archived"].includes(trip.status)) return null;
  const [tripAvailability] = await database
    .select({ returnDateIsPast: tripReturnDateIsPast(trips.returnDate) })
    .from(trips)
    .where(eq(trips.id, trip.id))
    .limit(1);
  const [destinationCountryImage] = trip.destinationCountryCode
    ? await database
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
        .limit(1)
    : [];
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
  const origin = await resolveLocation(
    database,
    trip.originAirportId
      ? `airport:${trip.originAirportId}`
      : `country:${trip.originCountryCode}`,
  );
  const destination = await resolveLocation(
    database,
    trip.destinationAirportId
      ? `airport:${trip.destinationAirportId}`
      : `country:${trip.destinationCountryCode}`,
  );
  const viewerMembershipStatus = await getViewerMembership(
    database,
    trip,
    viewerUserId,
  );
  const canViewPrivateContent = canViewTripContent(
    trip.visibility,
    viewerMembershipStatus,
  );

  // Al finalizar un viaje sus integrantes pasan de `approved` a `expired`.
  const members = await database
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
    .orderBy(asc(tripParticipants.requestedAt));
  const links = canViewPrivateContent
    ? await database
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
    : [];
  const pendingRequests =
    viewerMembershipStatus === "owner"
      ? await database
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
      : [];
  const displayNames = new Intl.DisplayNames([locale], { type: "region" });
  const localized = (location: Awaited<ReturnType<typeof resolveLocation>>) =>
    location.airportId
      ? location.name
      : (displayNames.of(location.countryCode) ?? location.name);
  return {
    ...trip,
    returnDateIsPast: tripAvailability?.returnDateIsPast ?? false,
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

type CapacityDatabase = Pick<Database, "select">;

type MembershipMessageDatabase = Pick<
  Database,
  "select" | "insert" | "execute"
>;

async function createMembershipSystemMessage(
  database: MembershipMessageDatabase,
  tripId: string,
  userId: string,
  action: "joined" | "left",
) {
  const [user] = await database
    .select({ name: users.name, username: users.username })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const displayName = user?.name ?? (user?.username ? `@${user.username}` : "");
  let [conversation] = await database
    .insert(conversations)
    .values({ tripId })
    .onConflictDoNothing({ target: conversations.tripId })
    .returning({ id: conversations.id });
  if (!conversation) {
    [conversation] = await database
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.tripId, tripId))
      .limit(1);
  }
  if (!conversation) return;
  await database.insert(messages).values({
    conversationId: conversation.id,
    senderId: userId,
    content: displayName,
    kind: "system",
    systemAction: action,
  });
  await database.execute(
    sql`select pg_notify('trip_chat', ${conversation.id})`,
  );
}

async function assertTripHasCapacity(
  database: CapacityDatabase,
  tripId: string,
  maxParticipants: number | null,
) {
  if (maxParticipants === null) return;
  const [result] = await database
    .select({ value: count() })
    .from(tripParticipants)
    .where(
      and(
        eq(tripParticipants.tripId, tripId),
        eq(tripParticipants.status, "approved"),
      ),
    );
  if (1 + Number(result?.value ?? 0) >= maxParticipants) {
    throw new TripFullError("Este viaje ya está completo.");
  }
}

type LocationDatabase = Pick<Database, "select">;

async function resolveLocation(database: LocationDatabase, id: string) {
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

function addLocationCondition(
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

function locationLabel(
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

function creatorLabel(name: string | null, username: string | null) {
  const display = name ?? username ?? "ViajerosHub";
  const initials = display
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return { name: display, initials };
}

function relativeDate(value: Date, locale: SupportedLocale) {
  const days = Math.round((value.getTime() - Date.now()) / 86_400_000);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    days,
    "day",
  );
}

function toneFor(id: string): TripCard["tone"] {
  return (["sea", "sunset", "forest"] as const)[id.charCodeAt(0) % 3]!;
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 120);
}
