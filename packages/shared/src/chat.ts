import { z } from "zod";

import { translate, type SupportedLocale, type TranslationKey } from "./i18n";

export const CHAT_MESSAGE_MAX_LENGTH = 1_000;

export const sendChatMessageSchema = z.object({
  content: z.string().trim().min(1).max(CHAT_MESSAGE_MAX_LENGTH),
});

export const chatMessageSchema = z.object({
  id: z.uuid(),
  content: z.string().min(1),
  createdAt: z.iso.datetime(),
  isOwn: z.boolean(),
  kind: z.enum(["message", "system"]),
  systemAction: z.string().nullable(),
  author: z.object({
    userId: z.uuid(),
    name: z.string().nullable(),
    username: z.string().nullable(),
    image: z.string().nullable(),
  }),
});

export const tripChatSchema = z.object({
  messages: z.array(chatMessageSchema),
});

export const tripConversationSummarySchema = z.object({
  tripSlug: z.string().min(1),
  tripTitle: z.string().min(1),
  lastMessage: z.string().nullable(),
  lastMessageAt: z.iso.datetime().nullable(),
  lastSenderName: z.string().nullable(),
  lastMessageKind: z.enum(["message", "system"]).nullable(),
  lastSystemAction: z.string().nullable(),
  unreadCount: z.number().int().nonnegative(),
});

export const tripConversationCenterSchema = z.array(
  tripConversationSummarySchema,
);

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type TripChat = z.infer<typeof tripChatSchema>;
export type SendChatMessage = z.infer<typeof sendChatMessageSchema>;
export type TripConversationSummary = z.infer<
  typeof tripConversationSummarySchema
>;

export function mergeChatMessages(
  current: ChatMessage[],
  incoming: ChatMessage[],
): ChatMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) ||
      left.id.localeCompare(right.id),
  );
}

export type ChatMessageLoad = "history" | "realtime" | "resync";

/** Incremental loads overlap to recover messages that commit out of order. */
export function getNewChatMessages(
  previous: ChatMessage[],
  merged: ChatMessage[],
): ChatMessage[] {
  const knownIds = new Set(previous.map((message) => message.id));
  return merged.filter((message) => !knownIds.has(message.id));
}

export function isIncomingChatMessage(message: ChatMessage) {
  return message.kind === "message" && !message.isOwn;
}

export function updateChatNewMessageCount(
  count: number,
  event:
    | { type: "reachedBottom" }
    | {
        type: ChatMessageLoad;
        nearBottom: boolean;
        newMessages: ChatMessage[];
      },
) {
  if (event.type === "reachedBottom") return 0;
  if (event.type !== "realtime" || event.nearBottom) return count;
  return count + event.newMessages.filter(isIncomingChatMessage).length;
}

export function formatSystemMessage(
  t: (key: TranslationKey, values?: Record<string, string | number>) => string,
  action: string | null,
  actorName: string | null | undefined,
  fallbackContent?: string,
) {
  if (action !== "joined" && action !== "left") return fallbackContent ?? "";
  return t(action === "joined" ? "chatMemberJoined" : "chatMemberLeft", {
    name: actorName?.trim() || t("aTraveler"),
  });
}

export function formatSystemMessageForLocale(
  locale: SupportedLocale,
  action: string | null,
  actorName: string | null | undefined,
  fallbackContent?: string,
) {
  return formatSystemMessage(
    (key, values) => translate(locale, key, values),
    action,
    actorName,
    fallbackContent,
  );
}
