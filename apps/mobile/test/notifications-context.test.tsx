import type { NotificationCenter } from "@viajeroshub/shared";
import { act } from "react";
import { Text } from "react-native";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  NotificationsProvider,
  useNotifications,
} from "../lib/notifications-context";

const mocks = vi.hoisted(() => ({
  addNotificationResponseReceivedListener: vi.fn(),
  handleUnauthorized: vi.fn(),
  listNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  registerPushToken: vi.fn(),
  router: { push: vi.fn() },
  status: "signedIn" as "signedIn" | "signedOut",
  subscribeNotifications: vi.fn(),
}));

const notificationCenter: NotificationCenter = {
  unreadCount: 1,
  notifications: [
    {
      id: "77d8ed2a-cdc0-49c9-a8a0-33f02ea66a63",
      type: "chat_message",
      tripSlug: "mallorca-paris",
      tripTitle: "Mallorca a París",
      actorName: "Ana",
      actorUsername: null,
      actorImage: null,
      requestId: null,
      preview: "¡Hola!",
      isRead: false,
      createdAt: "2026-10-27T12:00:00.000Z",
    },
  ],
};

vi.mock("expo-constants", () => ({ default: { expoConfig: null } }));
vi.mock("expo-device", () => ({ isDevice: false }));
vi.mock("expo-notifications", () => ({
  default: {},
  setNotificationHandler: vi.fn(),
  addNotificationResponseReceivedListener:
    mocks.addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("expo-secure-store", () => ({ setItemAsync: vi.fn() }));
vi.mock("expo-router", () => ({
  useRouter: () => mocks.router,
}));
vi.mock("react-native", () => ({ Platform: { OS: "ios" }, Text: "Text" }));
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    status: mocks.status,
    profile: mocks.status === "signedIn" ? { id: "owner-id" } : null,
    listNotifications: mocks.listNotifications,
    markNotificationRead: mocks.markNotificationRead,
    subscribeNotifications: mocks.subscribeNotifications,
    handleUnauthorized: mocks.handleUnauthorized,
    registerPushToken: mocks.registerPushToken,
  }),
}));
vi.mock("@/lib/i18n-context", () => ({ useI18n: () => ({ locale: "es" }) }));
vi.mock(
  "@/lib/notifications-state",
  () => import("../lib/notifications-state"),
);
vi.mock("@/lib/push-constants", () => ({ PUSH_TOKEN_KEY: "test-token" }));
vi.mock("@/lib/sse-reconnect", () => ({
  startSseReconnect: vi.fn(() => vi.fn()),
}));

function UnreadCount() {
  const { unreadCount } = useNotifications();
  return <Text>{`Unread: ${unreadCount}`}</Text>;
}

describe("NotificationsProvider push responses", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.addNotificationResponseReceivedListener.mockReset();
    mocks.addNotificationResponseReceivedListener.mockImplementation(() => ({
      remove: vi.fn(),
    }));
    mocks.listNotifications.mockReset().mockResolvedValue(notificationCenter);
    mocks.markNotificationRead.mockReset().mockResolvedValue(undefined);
    mocks.router.push.mockReset();
    mocks.status = "signedIn";
    mocks.subscribeNotifications.mockReset();
    root = createRoot({ textComponentTypes: ["Text"] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  it("opens the chat and marks the push notification read", async () => {
    await act(async () => {
      root.render(
        <NotificationsProvider>
          <UnreadCount />
        </NotificationsProvider>,
      );
      await Promise.resolve();
    });

    const listener = mocks.addNotificationResponseReceivedListener.mock
      .calls[0]?.[0] as (response: unknown) => void;
    await act(async () => {
      listener({
        notification: {
          request: {
            content: {
              data: {
                tripSlug: "mallorca-paris",
                type: "chat_message",
                notificationId: notificationCenter.notifications[0]!.id,
              },
            },
            identifier: "response-1",
          },
        },
      });
      await Promise.resolve();
    });

    expect(mocks.router.push).toHaveBeenCalledExactlyOnceWith(
      "/messages/mallorca-paris",
    );
    expect(mocks.markNotificationRead).toHaveBeenCalledExactlyOnceWith({
      notificationId: notificationCenter.notifications[0]!.id,
    });
    expect(
      root.container.queryAll(
        (node) => node.type === "Text" && node.children.includes("Unread: 0"),
      ),
    ).toHaveLength(1);
  });

  it("routes once before sign-in and marks the pending notification read after sign-in", async () => {
    mocks.status = "signedOut";
    await act(async () => {
      root.render(
        <NotificationsProvider>
          <UnreadCount />
        </NotificationsProvider>,
      );
      await Promise.resolve();
    });

    const listener = mocks.addNotificationResponseReceivedListener.mock
      .calls[0]?.[0] as (response: unknown) => void;
    const response = {
      notification: {
        request: {
          identifier: "cold-start-response",
          content: {
            data: {
              tripSlug: "mallorca-paris",
              type: "chat_message",
              notificationId: notificationCenter.notifications[0]!.id,
            },
          },
        },
      },
    };

    await act(async () => {
      listener(response);
      listener(response);
    });
    expect(mocks.router.push).toHaveBeenCalledExactlyOnceWith(
      "/messages/mallorca-paris",
    );
    expect(mocks.markNotificationRead).not.toHaveBeenCalled();

    mocks.status = "signedIn";
    await act(async () => {
      root.render(
        <NotificationsProvider>
          <UnreadCount />
        </NotificationsProvider>,
      );
      await Promise.resolve();
    });

    expect(mocks.router.push).toHaveBeenCalledExactlyOnceWith(
      "/messages/mallorca-paris",
    );
    expect(mocks.markNotificationRead).toHaveBeenCalledExactlyOnceWith({
      notificationId: notificationCenter.notifications[0]!.id,
    });
  });
});
