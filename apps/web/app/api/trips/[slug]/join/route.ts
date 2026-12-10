import {
  createJoinNotification,
  getUserProfileById,
  joinTrip,
  TripFullError,
  TripJoinCooldownError,
  TripNotFoundError,
  TripOwnerCannotJoinError,
  TripUnavailableError,
} from "@viajeroshub/database";
import { tripJoinResultSchema } from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { apiError, unauthorized } from "@/lib/http/responses";
import { sendNotificationPushes } from "@/lib/notification-push";
import { authenticatedUserId } from "@/lib/request-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const userId = await authenticatedUserId(request);
  if (!userId) return unauthorized();
  const profile = await getUserProfileById(getDatabase(), userId);
  if (!profile?.username || !profile.image) {
    return apiError("profile_incomplete_join", 403);
  }
  try {
    const slug = (await params).slug;
    const database = getDatabase();
    const result = await joinTrip(database, slug, userId);
    if (result.created) {
      const notificationIds = await createJoinNotification(database, {
        slug,
        actorId: userId,
        status: result.status === "pending" ? "pending" : "approved",
      });
      await sendNotificationPushes(database, notificationIds);
    }
    return Response.json(tripJoinResultSchema.parse(result));
  } catch (error) {
    if (error instanceof TripUnavailableError)
      return apiError("trip_unavailable", 409, { message: error.message });
    if (error instanceof TripJoinCooldownError)
      return apiError("join_limit", 429, { message: error.message });
    if (error instanceof TripNotFoundError)
      return apiError("trip_not_found", 404, { message: error.message });
    if (error instanceof TripOwnerCannotJoinError)
      return apiError("trip_owner_cannot_join", 409, {
        message: error.message,
      });
    if (error instanceof TripFullError)
      return apiError("trip_full", 409, { message: error.message });
    throw error;
  }
}
