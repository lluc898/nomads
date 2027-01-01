import { z } from "zod";

import { translate, type SupportedLocale, type TranslationKey } from "./i18n";

export const notificationTypeSchema = z.enum([
  "join_request",
  "join_accepted",
  "join_rejected",
  "participant_joined",
  "chat_message",
]);

export const pushNotificationDataSchema = z.object({
  tripSlug: z.string().min(1),
  type: notificationTypeSchema.optional().catch(undefined),
  notificationId: z.uuid().optional().catch(undefined),
});

export const notificationSchema = z.object({
  id: z.uuid(),
  type: notificationTypeSchema,
  tripSlug: z.string().min(1),
  tripTitle: z.string().min(1),
  actorName: z.string().nullable(),
  actorUsername: z.string().nullable(),
  actorImage: z.string().nullable(),
  requestId: z.uuid().nullable(),
  preview: z.string().nullable(),
  isRead: z.boolean(),
  createdAt: z.iso.datetime(),
});

export const notificationCenterSchema = z.object({
  notifications: z.array(notificationSchema),
  unreadCount: z.number().int().nonnegative(),
});

export const markNotificationsReadSchema = z.union([
  z.object({ notificationId: z.uuid() }),
  z.object({ all: z.literal(true) }),
]);

export const pushTokenInputSchema = z.object({
  token: z.string().min(10).max(255),
  platform: z.enum(["ios", "android"]),
  locale: z.enum(["es", "en", "ca", "fr", "de", "it", "pt", "nl"]),
});

export const tripNotificationPreferencesSchema = z.object({
  chatMuted: z.boolean(),
});

export type AppNotification = z.infer<typeof notificationSchema>;
export type NotificationCenter = z.infer<typeof notificationCenterSchema>;
export type NotificationType = z.infer<typeof notificationTypeSchema>;
export type PushNotificationData = z.infer<typeof pushNotificationDataSchema>;
export type TripNotificationPreferences = z.infer<
  typeof tripNotificationPreferencesSchema
>;

export function notificationTargetPath(
  data: Pick<PushNotificationData, "tripSlug" | "type">,
) {
  return data.type === "chat_message"
    ? `/messages/${data.tripSlug}`
    : `/trips/${data.tripSlug}`;
}

const notificationBodyKeys: Record<NotificationType, TranslationKey> = {
  join_request: "notificationJoinRequest",
  join_accepted: "notificationJoinAccepted",
  join_rejected: "notificationJoinRejected",
  participant_joined: "notificationParticipantJoined",
  chat_message: "notificationChatMessage",
};

export function notificationBodyKey(type: NotificationType): TranslationKey {
  return notificationBodyKeys[type];
}

export function notificationTitleKey(type: NotificationType): TranslationKey {
  return type === "chat_message" ? "newChatMessage" : "tripNotification";
}

type NotificationTextInput = Pick<
  AppNotification,
  "type" | "actorName" | "tripTitle" | "preview"
>;

type TranslateNotificationText = (
  key: TranslationKey,
  values?: Record<string, string | number>,
) => string;

export function notificationText(
  input: NotificationTextInput,
  t: TranslateNotificationText,
) {
  return t(notificationBodyKey(input.type), {
    actor: input.actorName ?? t("aTraveler"),
    trip: input.tripTitle,
    preview: input.preview ?? "",
  });
}

export function notificationTextForLocale(
  locale: SupportedLocale,
  input: NotificationTextInput,
) {
  return notificationText(input, (key, values) =>
    translate(locale, key, values),
  );
}
