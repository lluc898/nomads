import { and, eq, sql } from "drizzle-orm";

import type { Database } from "../client";
import { tripParticipants, trips } from "../schema";
import {
  TRIP_JOIN_LEAVE_COOLDOWN_HOURS,
  TRIP_JOIN_REJECTION_COOLDOWN_DAYS,
} from "./membership";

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
): Promise<{ status: ViewerMembership; joinAvailableAt: string | null }> {
  if (!userId) return { status: "none", joinAvailableAt: null };
  if (userId === trip.creatorId) {
    return { status: "owner", joinAvailableAt: null };
  }
  const { status, respondedAt } = tripParticipants;
  const leaveCooldown = sql`(${TRIP_JOIN_LEAVE_COOLDOWN_HOURS} * interval '1 hour')`;
  const rejectionCooldown = sql`(${TRIP_JOIN_REJECTION_COOLDOWN_DAYS} * interval '1 day')`;
  const [participant] = await database
    .select({
      status,
      joinAvailableAt: sql`case
        when ${status} = 'left' and ${respondedAt} >= now() - ${leaveCooldown}
          then ${respondedAt} + ${leaveCooldown}
        when ${status} = 'rejected' and ${respondedAt} >= now() - ${rejectionCooldown}
          then ${respondedAt} + ${rejectionCooldown}
      end`.mapWith(respondedAt),
    })
    .from(tripParticipants)
    .where(
      and(
        eq(tripParticipants.tripId, trip.id),
        eq(tripParticipants.userId, userId),
      ),
    )
    .limit(1);
  return {
    status: participant?.status ?? "none",
    joinAvailableAt: participant?.joinAvailableAt?.toISOString() ?? null,
  };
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
  const { status } = await getViewerMembership(database, trip, userId);
  return canViewTripContent(trip.visibility, status);
}
