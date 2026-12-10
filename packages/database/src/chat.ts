import type { ChatMessage, TripConversationSummary } from "@viajeroshub/shared";
import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  sql,
} from "drizzle-orm";

import type { Database } from "./client";
import { tripReturnDateIsPast } from "./trip-date";
import {
  conversations,
  messages,
  notifications,
  tripParticipants,
  trips,
  users,
} from "./schema";

export class TripChatNotFoundError extends Error {}
export class TripChatAccessError extends Error {}
export class TripChatRateLimitError extends Error {}
export class TripChatUnavailableError extends Error {}
export class TripChatCursorError extends Error {}

const MAX_MESSAGES_PER_MINUTE = 20;
// Relee el último minuto para recuperar mensajes cuya transacción confirmó tarde;
// el cliente deduplica los mensajes que ya recibió.
const CHAT_MESSAGE_CURSOR_OVERLAP_SECONDS = 60;
const chatSubscribers = new Map<string, Set<() => void>>();
let chatListener: ReturnType<Database["$client"]["listen"]> | null = null;

export async function listUserTripConversations(
  database: Database,
  userId: string,
): Promise<TripConversationSummary[]> {
  const rows = await database.execute<{
    tripSlug: string;
    tripTitle: string;
    lastMessage: string | null;
    lastMessageAt: Date | string | null;
    lastSenderName: string | null;
    lastMessageKind: "message" | "system" | null;
    lastSystemAction: string | null;
    unreadCount: number | string;
  }>(sql`
    select
      t.slug as "tripSlug",
      t.title as "tripTitle",
      latest.content as "lastMessage",
      latest.created_at as "lastMessageAt",
      sender.display_name as "lastSenderName",
      latest.kind as "lastMessageKind",
      latest.system_action as "lastSystemAction",
      (
        select count(*)
        from notifications n
        where n.user_id = ${userId}
          and n.trip_id = t.id
          and n.type = 'chat_message'
          and n.read_at is null
      ) as "unreadCount"
    from trips t
    left join conversations c on c.trip_id = t.id
    left join lateral (
      select m.content, m.created_at, m.sender_id, m.kind, m.system_action
      from messages m
      where m.conversation_id = c.id
        -- Quien abandonó el viaje no ve nada posterior a su salida.
        and not exists (
          select 1
          from trip_participants gone
          where gone.trip_id = t.id
            and gone.user_id = ${userId}
            and gone.status = 'left'
            and (gone.responded_at is null or m.created_at > gone.responded_at)
        )
      order by m.created_at desc
      limit 1
    ) latest on true
    left join users sender on sender.id = latest.sender_id
    where t.status in ('published', 'archived')
      and (
        t.creator_id = ${userId}
        or exists (
          select 1
          from trip_participants tp
          where tp.trip_id = t.id
            and tp.user_id = ${userId}
            and tp.status in ('approved', 'expired', 'left')
        )
      )
    order by coalesce(latest.created_at, t.created_at) desc
  `);
  return rows.map((row) => ({
    tripSlug: row.tripSlug,
    tripTitle: row.tripTitle,
    lastMessage: row.lastMessage,
    lastMessageAt: row.lastMessageAt
      ? new Date(row.lastMessageAt).toISOString()
      : null,
    lastSenderName: row.lastSenderName,
    lastMessageKind: row.lastMessageKind,
    lastSystemAction: row.lastSystemAction,
    unreadCount: Number(row.unreadCount),
  }));
}

export async function markTripChatNotificationsRead(
  database: Database,
  slug: string,
  userId: string,
) {
  const trip = await requireTripChatAccess(database, slug, userId);
  const updated = await database
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.tripId, trip.id),
        eq(notifications.type, "chat_message"),
        isNull(notifications.readAt),
      ),
    )
    .returning({ id: notifications.id });
  if (updated.length)
    await database.$client.notify("user_notifications", userId);
}

export async function listTripMessages(
  database: Database,
  slug: string,
  userId: string,
  after?: string,
): Promise<ChatMessage[]> {
  const trip = await requireTripChatAccess(database, slug, userId);
  const [conversation] = await database
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.tripId, trip.id))
    .limit(1);
  if (!conversation) return [];

  if (after) {
    const [cursor] = await database
      .select({ id: messages.id })
      .from(messages)
      .where(
        and(
          eq(messages.id, after),
          eq(messages.conversationId, conversation.id),
        ),
      )
      .limit(1);
    if (!cursor)
      throw new TripChatCursorError("El cursor no pertenece a este chat.");

    const rows = await database
      .select({
        id: messages.id,
        content: messages.content,
        kind: messages.kind,
        systemAction: messages.systemAction,
        createdAt: messages.createdAt,
        senderId: users.id,
        senderName: users.name,
        senderUsername: users.username,
        senderImage: users.image,
      })
      .from(messages)
      .innerJoin(users, eq(users.id, messages.senderId))
      .where(
        and(
          eq(messages.conversationId, conversation.id),
          sql`${messages.createdAt} >= (
            select cursor.created_at
            from ${messages} cursor
            where cursor.id = ${after}
              and cursor.conversation_id = ${conversation.id}
          ) - ${CHAT_MESSAGE_CURSOR_OVERLAP_SECONDS} * interval '1 second'`,
          // Quien abandonó el viaje no ve nada posterior a su salida.
          // La fecha permanece en SQL para conservar la precisión de PostgreSQL.
          trip.leftParticipantId
            ? lte(
                messages.createdAt,
                sql`(select ${tripParticipants.respondedAt} from ${tripParticipants} where ${tripParticipants.id} = ${trip.leftParticipantId})`,
              )
            : undefined,
        ),
      )
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(100);

    return rows.reverse().map((row) => toChatMessage(row, userId));
  }

  const rows = await database
    .select({
      id: messages.id,
      content: messages.content,
      kind: messages.kind,
      systemAction: messages.systemAction,
      createdAt: messages.createdAt,
      senderId: users.id,
      senderName: users.name,
      senderUsername: users.username,
      senderImage: users.image,
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.senderId))
    .where(
      and(
        eq(messages.conversationId, conversation.id),
        // La fecha se compara dentro de SQL para no perder los microsegundos.
        // Sin fecha de salida no se devuelve nada.
        trip.leftParticipantId
          ? lte(
              messages.createdAt,
              sql`(select ${tripParticipants.respondedAt} from ${tripParticipants} where ${tripParticipants.id} = ${trip.leftParticipantId})`,
            )
          : undefined,
      ),
    )
    .orderBy(desc(messages.createdAt))
    .limit(100);

  return rows.reverse().map((row) => toChatMessage(row, userId));
}

export async function sendTripMessage(
  database: Database,
  input: { slug: string; userId: string; content: string },
): Promise<ChatMessage> {
  const created = await database.transaction(async (transaction) => {
    const trip = await requireTripChatAccess(
      transaction,
      input.slug,
      input.userId,
      true,
    );
    if (trip.returnDateIsPast) {
      throw new TripChatUnavailableError("Este viaje ya ha terminado.");
    }
    let [conversation] = await transaction
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.tripId, trip.id))
      .limit(1);
    if (!conversation) {
      [conversation] = await transaction
        .insert(conversations)
        .values({ tripId: trip.id })
        .onConflictDoNothing({ target: conversations.tripId })
        .returning({ id: conversations.id });
      if (!conversation) {
        [conversation] = await transaction
          .select({ id: conversations.id })
          .from(conversations)
          .where(eq(conversations.tripId, trip.id))
          .limit(1);
      }
    }
    if (!conversation) throw new TripChatNotFoundError("Chat no encontrado.");

    const since = new Date(Date.now() - 60_000);
    const [recent] = await transaction
      .select({ value: count() })
      .from(messages)
      .where(
        and(
          eq(messages.senderId, input.userId),
          gte(messages.createdAt, since),
        ),
      );
    if (Number(recent?.value ?? 0) >= MAX_MESSAGES_PER_MINUTE) {
      throw new TripChatRateLimitError(
        "Has enviado demasiados mensajes. Espera un momento.",
      );
    }

    const [created] = await transaction
      .insert(messages)
      .values({
        conversationId: conversation.id,
        senderId: input.userId,
        content: input.content,
      })
      .returning({
        id: messages.id,
        content: messages.content,
        kind: messages.kind,
        systemAction: messages.systemAction,
        createdAt: messages.createdAt,
      });
    const [author] = await transaction
      .select({
        senderId: users.id,
        senderName: users.name,
        senderUsername: users.username,
        senderImage: users.image,
      })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);
    if (!created || !author)
      throw new TripChatNotFoundError("No se pudo enviar el mensaje.");
    return {
      conversationId: conversation.id,
      message: toChatMessage({ ...created, ...author }, input.userId),
    };
  });
  await database.$client.notify("trip_chat", created.conversationId);
  return created.message;
}

/** `live` indica si la persona puede recibir los mensajes nuevos. */
export async function getTripChatSubscription(
  database: Database,
  slug: string,
  userId: string,
) {
  const trip = await requireTripChatAccess(database, slug, userId);
  const [conversation] = await database
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.tripId, trip.id))
    .limit(1);
  if (!conversation) throw new TripChatNotFoundError("Chat no encontrado.");
  return { conversationId: conversation.id, live: !trip.leftParticipantId };
}

export async function subscribeToTripMessages(
  database: Database,
  conversationId: string,
  callback: () => void,
) {
  const subscribers = chatSubscribers.get(conversationId) ?? new Set();
  subscribers.add(callback);
  chatSubscribers.set(conversationId, subscribers);

  if (!chatListener) {
    chatListener = database.$client.listen("trip_chat", (payload) => {
      chatSubscribers.get(payload)?.forEach((subscriber) => subscriber());
    });
    try {
      await chatListener;
    } catch (error) {
      chatListener = null;
      subscribers.delete(callback);
      throw error;
    }
  } else {
    await chatListener;
  }

  return () => {
    const active = chatSubscribers.get(conversationId);
    active?.delete(callback);
    if (active?.size === 0) chatSubscribers.delete(conversationId);
  };
}

async function requireTripChatAccess(
  database: Pick<Database, "select">,
  slug: string,
  userId: string,
  write = false,
) {
  const [trip] = await database
    .select({
      id: trips.id,
      creatorId: trips.creatorId,
      status: trips.status,
      returnDateIsPast: tripReturnDateIsPast(trips.returnDate),
    })
    .from(trips)
    .where(
      and(
        eq(trips.slug, slug),
        inArray(trips.status, ["published", "archived"]),
      ),
    )
    .limit(1);
  if (!trip) throw new TripChatNotFoundError("Viaje no encontrado.");
  if (trip.creatorId === userId) {
    if (write && trip.status !== "published") {
      throw new TripChatAccessError(
        "Este chat está disponible solo para consulta.",
      );
    }
    return { ...trip, leftParticipantId: null };
  }
  const [participant] = await database
    .select({ id: tripParticipants.id, status: tripParticipants.status })
    .from(tripParticipants)
    .where(
      and(
        eq(tripParticipants.tripId, trip.id),
        eq(tripParticipants.userId, userId),
        inArray(tripParticipants.status, ["approved", "expired", "left"]),
      ),
    )
    .limit(1);
  if (!participant) {
    throw new TripChatAccessError(
      "El chat solo está disponible para integrantes del viaje.",
    );
  }
  if (
    write &&
    (trip.status !== "published" || participant.status !== "approved")
  ) {
    throw new TripChatAccessError(
      "Este chat está disponible solo para consulta.",
    );
  }
  return {
    ...trip,
    leftParticipantId: participant.status === "left" ? participant.id : null,
  };
}

function toChatMessage(
  row: {
    id: string;
    content: string;
    kind: "message" | "system";
    systemAction: string | null;
    createdAt: Date;
    senderId: string;
    senderName: string | null;
    senderUsername: string | null;
    senderImage: string | null;
  },
  viewerUserId: string,
): ChatMessage {
  return {
    id: row.id,
    content: row.content,
    kind: row.kind,
    systemAction: row.systemAction,
    createdAt: row.createdAt.toISOString(),
    isOwn: row.senderId === viewerUserId,
    author: {
      userId: row.senderId,
      name: row.senderName,
      username: row.senderUsername,
      image: row.senderImage,
    },
  };
}
