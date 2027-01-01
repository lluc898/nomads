import {
  formatDateRange,
  isoDateSchema,
  isoMonthSchema,
  type SupportedLocale,
  type TripCard,
  type TripCardPage,
  type TripFilters,
  type TripViewerRole,
} from "@viajeroshub/shared";
import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { Database } from "../client";
import { tripReturnDateIsPast } from "../trip-date";
import {
  addLocationCondition,
  creatorLabel,
  locationLabel,
  relativeDate,
  toneFor,
} from "./helpers";
import { airports, countries, tripParticipants, trips, users } from "../schema";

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
  const viewerParticipation = alias(tripParticipants, "viewer_participation");
  const viewerIsOwner = input.userId
    ? eq(trips.creatorId, input.userId)
    : undefined;
  const viewerJoin = input.userId
    ? and(
        eq(viewerParticipation.tripId, trips.id),
        eq(viewerParticipation.userId, input.userId),
        inArray(
          viewerParticipation.status,
          input.includeInactive
            ? ["approved", "pending", "expired"]
            : ["approved", "pending"],
        ),
      )
    : undefined;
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
  addNonMemberFilterConditions(
    baseConditions,
    input,
    viewerIsOwner &&
      or(viewerIsOwner, ne(viewerParticipation.status, "pending")),
  );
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
  if (viewerIsOwner) {
    baseConditions.push(
      or(viewerIsOwner, isNotNull(viewerParticipation.tripId))!,
    );
  }

  const hasSelectiveBaseFilters =
    input.origin !== undefined ||
    hasSpecificDestination ||
    validDateRange ||
    validMonth ||
    input.userId !== undefined ||
    input.minBudget !== undefined ||
    input.maxBudget !== undefined ||
    input.unlimitedCapacity === true ||
    input.minCapacity !== undefined ||
    input.maxCapacity !== undefined;

  const memberCounts =
    hasMemberFilters && !hasSelectiveBaseFilters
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
    ...(viewerIsOwner && {
      viewerRole: sql<TripViewerRole>`case
        when ${viewerIsOwner} then 'owner'
        when ${viewerParticipation.status} = 'pending' then 'pending'
        else 'member'
      end`,
    }),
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
  const rowsQuery = database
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
    )
    .$dynamic();
  if (viewerJoin) rowsQuery.leftJoin(viewerParticipation, viewerJoin);
  const rows = await rowsQuery
    .where(and(...conditions))
    .orderBy(desc(trips.createdAt), desc(trips.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const visibleRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = visibleRows.at(-1);
  const nextCursor =
    hasMore && lastRow ? formatTripCursor(lastRow.createdAt, lastRow.id) : null;
  const totalQuery = database.select({ value: count() }).from(trips).$dynamic();
  if (viewerJoin) totalQuery.leftJoin(viewerParticipation, viewerJoin);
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
    priceFrom:
      row.budget === null ||
      (row.visibility === "private" &&
        row.viewerRole !== "owner" &&
        row.viewerRole !== "member")
        ? null
        : Number(row.budget),
    currency: row.currency,
    availablePlaces:
      row.maxParticipants === null
        ? null
        : Math.max(
            row.maxParticipants - 1 - Number(row.approvedParticipantCount),
            0,
          ),
    visibility: row.visibility,
    ...(row.viewerRole && { viewerRole: row.viewerRole }),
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
  filters: TripFilters,
  canViewPrivateBudget?: SQL,
) {
  // El importe se compara tal cual, sin convertir divisas.
  if (filters.minBudget !== undefined || filters.maxBudget !== undefined) {
    // Solo entran los presupuestos que quien busca puede ver: si no, filtrar
    // permitiría deducir el de un viaje privado.
    conditions.push(isNotNull(trips.budget));
    conditions.push(or(eq(trips.visibility, "public"), canViewPrivateBudget)!);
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
