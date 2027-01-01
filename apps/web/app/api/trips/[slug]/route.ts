import { getTripDetail } from "@viajeroshub/database";
import { isSupportedLocale, tripDetailSchema } from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { apiError } from "@/lib/http/responses";
import { authenticatedUserId } from "@/lib/request-auth";
import { createTripLinkAccess } from "@/lib/trip-link-access";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const requestedLocale = new URL(request.url).searchParams.get("locale");
  const locale = isSupportedLocale(requestedLocale) ? requestedLocale : "es";
  const userId = await authenticatedUserId(request);
  const trip = await getTripDetail(
    getDatabase(),
    (await params).slug,
    locale,
    userId,
  );
  if (!trip) return apiError("trip_not_found", 404);

  if (trip.visibility === "private" && !userId) {
    return apiError("trip_not_found", 404);
  }

  return Response.json(
    tripDetailSchema.parse({
      id: trip.id,
      slug: trip.slug,
      status: trip.status,
      origin: trip.origin,
      destination: trip.destination,
      destinationImage: trip.destinationImage,
      departureDate: trip.departureDate,
      returnDate: trip.returnDate,
      returnDateIsPast: trip.returnDateIsPast,
      description: trip.description ?? "",
      visibility: trip.visibility,
      budget: trip.budget,
      currency: trip.currency,
      maxParticipants: trip.maxParticipants,
      availablePlaces: trip.availablePlaces,
      isFull: trip.isFull,
      canViewPrivateContent: trip.canViewPrivateContent,
      viewerMembershipStatus: trip.viewerMembershipStatus,
      viewerJoinAvailableAt: trip.viewerJoinAvailableAt,
      creator: trip.creator
        ? { name: trip.creator.name, username: trip.creator.username }
        : null,
      links: trip.links.map(({ id, name, type }) => ({
        id,
        name,
        type,
        href:
          trip.visibility === "private" && userId && process.env.AUTH_SECRET
            ? `/go/${id}?access=${encodeURIComponent(
                createTripLinkAccess(id, userId, process.env.AUTH_SECRET),
              )}`
            : `/go/${id}`,
      })),
      participants: trip.participants,
      pendingRequests: trip.pendingRequests,
    }),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
