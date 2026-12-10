import {
  createJoinReviewNotification,
  reviewTripJoinRequest,
  TripFullError,
  TripJoinRequestNotFoundError,
  TripNotFoundError,
  TripOwnerRequiredError,
  TripUnavailableError,
} from "@viajeroshub/database";
import {
  tripJoinRequestIdSchema,
  tripJoinReviewSchema,
  tripJoinReviewResultSchema,
} from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { apiError, unauthorized } from "@/lib/http/responses";
import { readJsonBody } from "@/lib/http/read-body";
import { sendNotificationPushes } from "@/lib/notification-push";
import { authenticatedUserId } from "@/lib/request-auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string; requestId: string }> },
) {
  const { slug, requestId } = await params;
  if (!tripJoinRequestIdSchema.safeParse(requestId).success) {
    return apiError("request_not_found", 404);
  }
  const reviewerId = await authenticatedUserId(request);
  if (!reviewerId) return unauthorized();
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = tripJoinReviewSchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError("invalid_action", 400);
  }
  try {
    const database = getDatabase();
    const result = await reviewTripJoinRequest(database, {
      slug,
      requestId,
      reviewerId,
      action: parsed.data.action,
    });
    const notificationIds = await createJoinReviewNotification(database, {
      requestId,
      reviewerId,
      accepted: parsed.data.action === "accept",
    });
    await sendNotificationPushes(database, notificationIds);
    return Response.json(tripJoinReviewResultSchema.parse(result));
  } catch (error) {
    if (error instanceof TripUnavailableError)
      return apiError("trip_unavailable", 409, { message: error.message });
    if (
      error instanceof TripNotFoundError ||
      error instanceof TripJoinRequestNotFoundError
    ) {
      return apiError("request_not_found", 404, { message: error.message });
    }
    if (error instanceof TripOwnerRequiredError)
      return apiError("trip_owner_required", 403, { message: error.message });
    if (error instanceof TripFullError)
      return apiError("trip_full", 409, { message: error.message });
    throw error;
  }
}
