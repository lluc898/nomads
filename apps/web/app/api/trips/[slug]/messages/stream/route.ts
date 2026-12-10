import {
  getTripChatSubscription,
  subscribeToTripMessages,
  TripChatAccessError,
  TripChatNotFoundError,
} from "@viajeroshub/database";

import { getDatabase } from "@/lib/database";
import { authenticatedUserId } from "@/lib/request-auth";
import { apiError, unauthorized } from "@/lib/http/responses";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const userId = await authenticatedUserId(request);
  if (!userId) return unauthorized();

  let subscription: Awaited<ReturnType<typeof getTripChatSubscription>>;
  try {
    subscription = await getTripChatSubscription(
      getDatabase(),
      (await params).slug,
      userId,
    );
  } catch (error) {
    if (error instanceof TripChatAccessError) {
      return apiError("chat_access_denied", 403, { message: error.message });
    }
    if (error instanceof TripChatNotFoundError) {
      return apiError("chat_not_found", 404, { message: error.message });
    }
    throw error;
  }

  const encoder = new TextEncoder();
  let cleanup: () => void = () => {};
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let closed = false;
  const stream = new ReadableStream({
    start(controller) {
      const close = () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        cleanup();
        try {
          controller.close();
        } catch {
          // The client may already have closed the stream.
        }
      };
      request.signal.addEventListener("abort", close, { once: true });
      controller.enqueue(encoder.encode("event: ready\ndata: {}\n\n"));
      heartbeat = setInterval(() => {
        if (!closed) controller.enqueue(encoder.encode(": keepalive\n\n"));
      }, 20_000);
      // Sin suscripción, el stream solo mantiene la conexión: así los clientes
      // no la tratan como un error ni reintentan en bucle.
      if (!subscription.live) return;
      void subscribeToTripMessages(
        getDatabase(),
        subscription.conversationId,
        () => {
          if (!closed)
            controller.enqueue(encoder.encode("event: messages\ndata: {}\n\n"));
        },
      )
        .then((unsubscribe) => {
          if (closed) unsubscribe();
          else cleanup = unsubscribe;
        })
        .catch((error) => {
          if (!closed) controller.error(error);
          close();
        });
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "private, no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
