import { and, eq } from "drizzle-orm";

import type { Database } from "../client";
import { tripParticipants, trips } from "../schema";

type ViewerMembership =
  "owner" | "none" | (typeof tripParticipants.$inferSelect)["status"];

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

export async function getViewerMembership(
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
