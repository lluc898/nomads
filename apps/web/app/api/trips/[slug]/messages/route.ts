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

import { auth } from "@/auth";
import { getDatabase } from "@/lib/database";
import { readJsonBody } from "@/lib/http/read-body";
import { sendNotificationPushes } from "@/lib/notification-push";
import { getBearerToken, requireMobileAuth } from "@/lib/mobile-auth";

type RouteContext = { params: Promise<{ slug: string }> };
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: RouteContext) {
  const userId = await authenticatedUserId(request);
  if (!userId) return unauthorized();
  const after = new URL(request.url).searchParams.get("after");
  if (after !== null && !UUID_PATTERN.test(after)) {
    return Response.json({ code: "invalid_cursor" }, { status: 400 });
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
    return Response.json(
      { message: "El mensaje no es válido.", errors: parsed.error.flatten() },
      { status: 400 },
    );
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

async function authenticatedUserId(request: Request) {
  if (getBearerToken(request)) {
    return (await requireMobileAuth(request))?.user.id ?? null;
  }
  return (await auth())?.user?.id ?? null;
}

function unauthorized() {
  return Response.json({ message: "No autorizado." }, { status: 401 });
}

function noStore() {
  return { headers: { "Cache-Control": "private, no-store" } };
}

function chatErrorResponse(error: unknown) {
  if (error instanceof TripChatCursorError) {
    return Response.json({ code: "invalid_cursor" }, { status: 400 });
  }
  if (error instanceof TripChatUnavailableError) {
    return Response.json(
      { message: error.message, code: "trip_unavailable" },
      { status: 409 },
    );
  }
  if (error instanceof TripChatNotFoundError) {
    return Response.json({ message: error.message }, { status: 404 });
  }
  if (error instanceof TripChatAccessError) {
    return Response.json({ message: error.message }, { status: 403 });
  }
  if (error instanceof TripChatRateLimitError) {
    return Response.json({ message: error.message }, { status: 429 });
  }
  throw error;
}
