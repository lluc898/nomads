import {
  createChatNotifications,
  listTripMessages,
  markTripChatNotificationsRead,
  sendTripMessage,
  TripChatAccessError,
  TripChatCursorError,
  TripChatNotFoundError,
  TripChatRateLimitError,
  TripChatUnavailableError,
} from "@viajeroshub/database";
import {
  chatMessageSchema,
  sendChatMessageSchema,
  tripChatSchema,
} from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { readJsonBody } from "@/lib/http/read-body";
import { apiError, noStore, unauthorized } from "@/lib/http/responses";
import { sendNotificationPushes } from "@/lib/notification-push";
import { authenticatedUserId } from "@/lib/request-auth";

type RouteContext = { params: Promise<{ slug: string }> };
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: RouteContext) {
  const userId = await authenticatedUserId(request);
  if (!userId) return unauthorized();
  const after = new URL(request.url).searchParams.get("after");
  if (after !== null && !UUID_PATTERN.test(after)) {
    return apiError("invalid_cursor", 400);
  }
  try {
    const database = getDatabase();
    const slug = (await params).slug;
    const messages = await listTripMessages(
      database,
      slug,
      userId,
      after ?? undefined,
    );
    await markTripChatNotificationsRead(database, slug, userId);
    return Response.json(tripChatSchema.parse({ messages }), noStore());
  } catch (error) {
    return chatErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  const userId = await authenticatedUserId(request);
  if (!userId) return unauthorized();
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = sendChatMessageSchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError("invalid_message", 400, {
      errors: parsed.error.flatten(),
    });
  }
  try {
    const slug = (await params).slug;
    const database = getDatabase();
    const message = await sendTripMessage(database, {
      slug,
      userId,
      content: parsed.data.content,
    });
    const notificationIds = await createChatNotifications(database, {
      slug,
      actorId: userId,
      preview: message.content,
    });
    await sendNotificationPushes(database, notificationIds);
    return Response.json(chatMessageSchema.parse(message), {
      status: 201,
      headers: noStore().headers,
    });
  } catch (error) {
    return chatErrorResponse(error);
  }
}

function chatErrorResponse(error: unknown) {
  if (error instanceof TripChatCursorError) {
    return apiError("invalid_cursor", 400, { message: error.message });
  }
  if (error instanceof TripChatUnavailableError) {
    return apiError("trip_unavailable", 409, { message: error.message });
  }
  if (error instanceof TripChatNotFoundError) {
    return apiError("chat_not_found", 404, { message: error.message });
  }
  if (error instanceof TripChatAccessError) {
    return apiError("chat_access_denied", 403, { message: error.message });
  }
  if (error instanceof TripChatRateLimitError) {
    return apiError("rate_limited", 429, { message: error.message });
  }
  throw error;
}
