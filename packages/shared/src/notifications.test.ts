import { describe, expect, it } from "vitest";

import {
  markNotificationsReadSchema,
  notificationBodyKey,
  notificationCenterSchema,
  notificationTargetPath,
  notificationTextForLocale,
  notificationTitleKey,
  pushNotificationDataSchema,
  pushTokenInputSchema,
} from "./notifications";

describe("notification contracts", () => {
  it("accepts a notification center response", () => {
    expect(
      notificationCenterSchema.parse({
        unreadCount: 1,
        notifications: [
          {
            id: "48fdfc49-3ae4-4dd6-a053-a05e37bb0692",
            type: "join_request",
            tripSlug: "mallorca-turquia",
            tripTitle: "Viaje a Turquía",
            actorName: "Lluc",
            actorUsername: "lluc",
            actorImage: null,
            requestId: "77d8ed2a-cdc0-49c9-a8a0-33f02ea66a63",
            preview: null,
            isRead: false,
            createdAt: "2026-10-27T12:00:00.000Z",
          },
        ],
      }).unreadCount,
    ).toBe(1);
  });

  it("validates read actions and Expo push tokens", () => {
    expect(markNotificationsReadSchema.parse({ all: true })).toEqual({
      all: true,
    });
    expect(
      pushTokenInputSchema.safeParse({
        token: "ExponentPushToken[example]",
        platform: "ios",
        locale: "es",
      }).success,
    ).toBe(true);
  });
});

describe("notification text", () => {
  it.each([
    [
      "join_request",
      "Ana quiere unirse a Islandia.",
      "Ana wants to join Iceland.",
    ],
    [
      "join_accepted",
      "Tu solicitud para Islandia ha sido aceptada.",
      "Your request to join Iceland was accepted.",
    ],
    [
      "join_rejected",
      "Tu solicitud para Islandia no ha sido aceptada.",
      "Your request to join Iceland was not accepted.",
    ],
    [
      "participant_joined",
      "Ana se ha unido a Islandia.",
      "Ana joined Iceland.",
    ],
    ["chat_message", "Ana: ¡Nos vemos!", "Ana: See you!"],
  ] as const)(
    "formats %s consistently in Spanish and English",
    (type, es, en) => {
      const input = {
        type,
        actorName: "Ana",
        tripTitle: "Islandia",
        preview: "¡Nos vemos!",
      };

      expect(notificationTextForLocale("es", input)).toBe(es);
      expect(
        notificationTextForLocale("en", {
          ...input,
          tripTitle: "Iceland",
          preview: "See you!",
        }),
      ).toBe(en);
    },
  );

  it("uses the localized traveler fallback and an empty preview for null values", () => {
    expect(
      notificationTextForLocale("es", {
        type: "chat_message",
        actorName: null,
        tripTitle: "Islandia",
        preview: null,
      }),
    ).toBe("Un viajero: ");
    expect(
      notificationTextForLocale("en", {
        type: "join_request",
        actorName: null,
        tripTitle: "Iceland",
        preview: null,
      }),
    ).toBe("A traveler wants to join Iceland.");
  });

  it("maps notification titles and bodies to shared translation keys", () => {
    expect(notificationTitleKey("chat_message")).toBe("newChatMessage");
    expect(notificationTitleKey("join_request")).toBe("tripNotification");
    expect(notificationBodyKey("join_request")).toBe("notificationJoinRequest");
  });
});

describe("push notification navigation", () => {
  it.each([
    ["chat_message", "/messages/mallorca-paris"],
    ["join_request", "/trips/mallorca-paris"],
    [undefined, "/trips/mallorca-paris"],
  ] as const)(
    "routes %s payloads to the matching destination",
    (type, path) => {
      expect(notificationTargetPath({ type, tripSlug: "mallorca-paris" })).toBe(
        path,
      );
    },
  );

  it("validates push data while allowing legacy payloads without a type", () => {
    expect(
      pushNotificationDataSchema.parse({ tripSlug: "mallorca-paris" }),
    ).toEqual({ tripSlug: "mallorca-paris" });
    expect(
      pushNotificationDataSchema.parse({
        tripSlug: "mallorca-paris",
        type: "chat_message",
        notificationId: "77d8ed2a-cdc0-49c9-a8a0-33f02ea66a63",
      }),
    ).toMatchObject({ type: "chat_message" });
  });

  it("falls back to the trip page when a payload has unknown optional fields", () => {
    const data = pushNotificationDataSchema.parse({
      tripSlug: "mallorca-paris",
      type: "future_notification_type",
      notificationId: "not-a-uuid",
    });

    expect(data).toEqual({ tripSlug: "mallorca-paris" });
    expect(notificationTargetPath(data)).toBe("/trips/mallorca-paris");
  });
});
