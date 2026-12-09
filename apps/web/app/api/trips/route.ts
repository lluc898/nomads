import {
  createPublishedTrip,
  findTripCardPage,
  getUserProfileById,
  InvalidTripLocationError,
  TripCreationRateLimitError,
} from "@viajeroshub/database";
import {
  createTripInputSchema,
  isSupportedLocale,
  searchTripParamsSchema,
  tripFilterNames,
  tripFiltersSchema,
} from "@viajeroshub/shared";

import { auth } from "@/auth";
import { getDatabase } from "@/lib/database";
import { readJsonBody, requestBodyLimits } from "@/lib/http/read-body";
import { getBearerToken, requireMobileAuth } from "@/lib/mobile-auth";
import {
  checkRateLimit,
  RATE_LIMITS,
  rateLimitKey,
  rateLimitResponse,
  trustedClientIp,
} from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const rate = checkRateLimit(
    rateLimitKey("GET /api/trips", trustedClientIp(request.headers)),
    RATE_LIMITS.tripSearch,
  );
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);
  const url = new URL(request.url);
  const searchParams = searchTripParamsSchema.safeParse({
    origin: readQueryValue(url, "origin"),
    destination: readQueryValue(url, "destination"),
    departureDate: readQueryValue(url, "departureDate"),
    returnDate: readQueryValue(url, "returnDate"),
    flexibleMonth: readQueryValue(url, "flexibleMonth"),
  });
  const filters = tripFiltersSchema.safeParse(
    Object.fromEntries(
      tripFilterNames.map((name) => [name, readQueryValue(url, name)]),
    ),
  );
  if (!searchParams.success || !filters.success) {
    const errors = {
      ...(searchParams.success ? {} : searchParams.error.flatten().fieldErrors),
      ...(filters.success ? {} : filters.error.flatten().fieldErrors),
    };
    return Response.json(
      { message: "Revisa los filtros.", errors },
      { status: 400 },
    );
  }
  const mine = url.searchParams.get("mine") === "true";
  const creatorId = mine ? await authenticatedUserId(request) : undefined;
  if (mine && !creatorId)
    return Response.json({ message: "No autorizado." }, { status: 401 });
  const requestedLocale = url.searchParams.get("locale");
  const locale = isSupportedLocale(requestedLocale) ? requestedLocale : "es";
  const { origin, destination, departureDate, returnDate, flexibleMonth } =
    searchParams.data;
  const hasSearch = Boolean(
    origin ||
    destination ||
    departureDate ||
    flexibleMonth ||
    Object.values(filters.data).some((value) => value !== undefined),
  );
  const page = await findTripCardPage(getDatabase(), {
    ...filters.data,
    origin,
    destination,
    departureDate,
    returnDate,
    flexibleMonth,
    userId: creatorId ?? undefined,
    includeInactive: mine,
    locale,
    cursor: url.searchParams.get("cursor") ?? undefined,
    limit: parseTripLimit(url.searchParams.get("limit")),
    includeTotal: hasSearch && url.searchParams.get("includeTotal") !== "false",
  });
  return Response.json(page, {
    headers: {
      "Cache-Control": mine
        ? "private, no-store"
        : "public, max-age=30, stale-while-revalidate=60",
    },
  });
}

function readQueryValue(url: URL, name: string) {
  const values = url.searchParams.getAll(name);
  if (values.length === 0) return undefined;
  return values.length === 1 ? values[0] : values;
}

export async function POST(request: Request) {
  const userId = await authenticatedUserId(request);
  if (!userId)
    return Response.json({ message: "No autorizado." }, { status: 401 });
  const body = await readJsonBody(request, requestBodyLimits.tripJson);
  if (!body.ok) return body.response;

  const profile = await getUserProfileById(getDatabase(), userId);
  if (!profile?.username || !profile.image) {
    return Response.json(
      { message: "Completa tu perfil antes de crear un viaje." },
      { status: 403 },
    );
  }

  const parsed = createTripInputSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json(
      {
        message: "Revisa los datos del viaje.",
        errors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }
  const today = new Date().toISOString().slice(0, 10);
  if (parsed.data.departureDate < today) {
    return Response.json(
      { message: "La fecha de ida no puede estar en el pasado." },
      { status: 400 },
    );
  }

  try {
    const trip = await createPublishedTrip(getDatabase(), userId, parsed.data, {
      maxPerDay: RATE_LIMITS.tripCreation.limit,
    });
    return Response.json(trip, { status: 201 });
  } catch (error) {
    if (error instanceof TripCreationRateLimitError) {
      return Response.json(
        { message: "Has alcanzado el límite diario de creación de viajes." },
        {
          status: 429,
          headers: { "Retry-After": String(error.retryAfter) },
        },
      );
    }
    if (error instanceof InvalidTripLocationError) {
      return Response.json({ message: error.message }, { status: 400 });
    }
    throw error;
  }
}

async function authenticatedUserId(request: Request) {
  if (getBearerToken(request)) {
    return (await requireMobileAuth(request))?.user.id ?? null;
  }
  return (await auth())?.user?.id ?? null;
}

function parseTripLimit(value: string | null) {
  const parsed = Number(value ?? 12);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 30) : 12;
}
