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
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  getExpoPushTokenAsync: vi.fn(),
  device: false,
  projectId: null as string | null,
  setItemAsync: vi.fn(),
  appStateChange: undefined as ((state: string) => void) | undefined,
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

vi.mock("expo-constants", () => ({
  default: {
    get expoConfig() {
      return mocks.projectId
        ? { extra: { eas: { projectId: mocks.projectId } } }
        : null;
    },
  },
}));
vi.mock("expo-device", () => ({
  get isDevice() {
    return mocks.device;
  },
}));
vi.mock("expo-notifications", () => ({
  default: {},
  setNotificationHandler: vi.fn(),
  addNotificationResponseReceivedListener:
    mocks.addNotificationResponseReceivedListener,
  getPermissionsAsync: mocks.getPermissionsAsync,
  requestPermissionsAsync: mocks.requestPermissionsAsync,
  getExpoPushTokenAsync: mocks.getExpoPushTokenAsync,
  getLastNotificationResponseAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("expo-secure-store", () => ({ setItemAsync: mocks.setItemAsync }));
vi.mock("expo-router", () => ({
  useRouter: () => mocks.router,
}));
vi.mock("react-native", () => ({
  AppState: {
    addEventListener: vi.fn(
      (_event: string, listener: (state: string) => void) => {
        mocks.appStateChange = listener;
        return { remove: vi.fn() };
      },
    ),
  },
  Platform: { OS: "ios" },
  Text: "Text",
}));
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

function NotificationCounts() {
  const { unreadCount, unreadChatCount } = useNotifications();
  return <Text>{`Unread: ${unreadCount}; chat: ${unreadChatCount}`}</Text>;
}

function PushPermissionState() {
  const { pushPermission } = useNotifications();
  return (
    <Text>{`Push: ${pushPermission.status}:${pushPermission.canAskAgain}`}</Text>
  );
}

function EnablePushButton() {
  const { enablePush } = useNotifications();
  return <Text onPress={() => void enablePush()}>Enable push in test</Text>;
}

describe("NotificationsProvider push responses", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.addNotificationResponseReceivedListener.mockReset();
    mocks.addNotificationResponseReceivedListener.mockImplementation(() => ({
      remove: vi.fn(),
    }));
    mocks.getPermissionsAsync.mockReset().mockResolvedValue({
      status: "undetermined",
      canAskAgain: true,
    });
    mocks.requestPermissionsAsync.mockReset().mockResolvedValue({
      status: "granted",
      canAskAgain: true,
    });
    mocks.getExpoPushTokenAsync.mockReset().mockResolvedValue({
      data: "ExponentPushToken[test]",
    });
    mocks.device = false;
    mocks.projectId = null;
    mocks.setItemAsync.mockReset().mockResolvedValue(undefined);
    mocks.registerPushToken.mockReset().mockResolvedValue(undefined);
    mocks.appStateChange = undefined;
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

  it("does not ask for push permission automatically after sign-in", async () => {
    await act(async () => {
      root.render(
        <NotificationsProvider>
          <UnreadCount />
        </NotificationsProvider>,
      );
      await Promise.resolve();
    });

    expect(mocks.getPermissionsAsync).toHaveBeenCalled();
    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it("keeps the all-notification count and exposes only unread chat messages separately", async () => {
    mocks.listNotifications.mockResolvedValueOnce({
      unreadCount: 2,
      notifications: [
        { ...notificationCenter.notifications[0]!, isRead: false },
        {
          ...notificationCenter.notifications[0]!,
          id: "join-request",
          type: "join_request",
          isRead: false,
        },
        {
          ...notificationCenter.notifications[0]!,
          id: "read-chat-message",
          isRead: true,
        },
      ],
    });
    await act(async () => {
      root.render(
        <NotificationsProvider>
          <NotificationCounts />
        </NotificationsProvider>,
      );
      await Promise.resolve();
    });

    expect(
      root.container
        .queryAll((node) => node.type === "Text")
        .some((node) => node.children.includes("Unread: 2; chat: 1")),
    ).toBe(true);
  });

  it("refreshes the permission state when the app returns to the foreground", async () => {
    await act(async () => {
      root.render(
        <NotificationsProvider>
          <PushPermissionState />
        </NotificationsProvider>,
      );
      await Promise.resolve();
    });
    expect(
      root.container
        .queryAll((node) => node.type === "Text")
        .map((node) => node.children.join(""))
        .join(""),
    ).toContain("Push: undetermined:true");

    mocks.getPermissionsAsync.mockResolvedValueOnce({
      status: "denied",
      canAskAgain: false,
    });
    await act(async () => {
      mocks.appStateChange?.("active");
      await Promise.resolve();
    });

    expect(
      root.container
        .queryAll((node) => node.type === "Text")
        .map((node) => node.children.join(""))
        .join(""),
    ).toContain("Push: denied:false");
  });

  it("registers the push token after the user grants permission", async () => {
    mocks.device = true;
    mocks.projectId = "project-id";
    await act(async () => {
      root.render(
        <NotificationsProvider>
          <EnablePushButton />
        </NotificationsProvider>,
      );
      await Promise.resolve();
    });

    const enable = root.container.queryAll(
      (node) =>
        node.type === "Text" && node.children.includes("Enable push in test"),
    )[0];
    await act(async () => enable?.props.onPress());

    expect(mocks.requestPermissionsAsync).toHaveBeenCalledOnce();
    expect(mocks.getExpoPushTokenAsync).toHaveBeenCalledExactlyOnceWith({
      projectId: "project-id",
    });
    expect(mocks.registerPushToken).toHaveBeenCalledExactlyOnceWith(
      "ExponentPushToken[test]",
      "ios",
      "es",
    );
    expect(mocks.setItemAsync).toHaveBeenCalledExactlyOnceWith(
      "test-token",
      "ExponentPushToken[test]",
    );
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
