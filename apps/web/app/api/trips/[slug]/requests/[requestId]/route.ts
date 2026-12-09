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
} from "@viajeroshub/shared";

import { auth } from "@/auth";
import { getDatabase } from "@/lib/database";
import { readJsonBody } from "@/lib/http/read-body";
import { sendNotificationPushes } from "@/lib/notification-push";
import { getBearerToken, requireMobileAuth } from "@/lib/mobile-auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string; requestId: string }> },
) {
  const { slug, requestId } = await params;
  if (!tripJoinRequestIdSchema.safeParse(requestId).success) {
    return Response.json(
      { message: "Solicitud no encontrada." },
      { status: 404 },
    );
  }
  const reviewerId = await authenticatedUserId(request);
  if (!reviewerId)
    return Response.json({ message: "No autorizado." }, { status: 401 });
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = tripJoinReviewSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json({ message: "Acción no válida." }, { status: 400 });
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
    return Response.json(result);
  } catch (error) {
    if (error instanceof TripUnavailableError)
      return Response.json(
        { message: error.message, code: "trip_unavailable" },
        { status: 409 },
      );
    if (
      error instanceof TripNotFoundError ||
      error instanceof TripJoinRequestNotFoundError
    ) {
      return Response.json({ message: error.message }, { status: 404 });
    }
    if (error instanceof TripOwnerRequiredError)
      return Response.json({ message: error.message }, { status: 403 });
    if (error instanceof TripFullError)
      return Response.json({ message: error.message }, { status: 409 });
    throw error;
  }
}

async function authenticatedUserId(request: Request) {
  if (getBearerToken(request)) {
    return (await requireMobileAuth(request))?.user.id ?? null;
  }
  return (await auth())?.user?.id ?? null;
}
