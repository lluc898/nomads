import {
  notificationTargetPath,
  pushNotificationDataSchema,
  type AppNotification,
} from "@viajeroshub/shared";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";

import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";
import {
  emptyNotifications,
  loadFailed,
  loadSucceeded,
  markedAllRead,
  markedRead,
  notificationsFor,
  refreshStarted,
  unreadChatCount as selectUnreadChatCount,
} from "@/lib/notifications-state";
import { PUSH_TOKEN_KEY } from "@/lib/push-constants";
import type { PushPermissionStatus } from "@/lib/push-permission";
import { startSseReconnect } from "@/lib/sse-reconnect";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

type NotificationsContextValue = {
  notifications: AppNotification[];
  unreadCount: number;
  unreadChatCount: number;
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  markRead: (notificationId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  pushPermission: { status: PushPermissionStatus; canAskAgain: boolean };
  enablePush: () => Promise<void>;
  refreshPushPermission: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(
  null,
);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { locale } = useI18n();
  const {
    status,
    profile,
    listNotifications,
    markNotificationRead,
    subscribeNotifications,
    handleUnauthorized,
    registerPushToken,
  } = useAuth();
  const owner = profile?.id ?? null;
  const [state, setState] = useState(() => emptyNotifications(owner));
  // Reset while rendering, so another account's data is never painted.
  if (state.owner !== owner) setState(notificationsFor(state, owner));
  const { notifications, unreadCount, loading, error } = notificationsFor(
    state,
    owner,
  );
  const unreadChatCount = selectUnreadChatCount(notifications);
  const [pushPermission, setPushPermission] = useState<{
    status: PushPermissionStatus;
    canAskAgain: boolean;
  }>({ status: "undetermined", canAskAgain: true });

  const refresh = useCallback(async () => {
    if (status !== "signedIn") return;
    setState((current) => refreshStarted(current, owner));
    try {
      const center = await listNotifications();
      setState((current) => loadSucceeded(current, owner, center));
    } catch (caught) {
      console.warn("Notifications load failed", caught);
      setState((current) => loadFailed(current, owner));
      throw caught;
    }
  }, [listNotifications, owner, status]);

  const markRead = useCallback(
    async (notificationId: string) => {
      setState((current) => markedRead(current, owner, notificationId));
      await markNotificationRead({ notificationId });
    },
    [markNotificationRead, owner],
  );

  const registerPushTokenIfSupported = useCallback(async () => {
    if (!Device.isDevice) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as
      string | undefined;
    if (!projectId || (Platform.OS !== "ios" && Platform.OS !== "android"))
      return;
    const platform = Platform.OS;
    const pushToken = await Notifications.getExpoPushTokenAsync({ projectId });
    await registerPushToken(pushToken.data, platform, locale);
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, pushToken.data);
  }, [locale, registerPushToken]);

  const refreshPushPermission = useCallback(async () => {
    const current = await Notifications.getPermissionsAsync();
    const next = {
      status: current.status as PushPermissionStatus,
      canAskAgain: current.canAskAgain,
    };
    setPushPermission(next);
    if (status === "signedIn" && next.status === "granted") {
      await registerPushTokenIfSupported();
    }
  }, [registerPushTokenIfSupported, status]);

  const enablePush = useCallback(async () => {
    const current = await Notifications.getPermissionsAsync();
    const permission =
      current.status === "granted" || !current.canAskAgain
        ? current
        : await Notifications.requestPermissionsAsync();
    const next = {
      status: permission.status as PushPermissionStatus,
      canAskAgain: permission.canAskAgain,
    };
    setPushPermission(next);
    if (next.status === "granted") await registerPushTokenIfSupported();
  }, [registerPushTokenIfSupported]);
  const markReadRef = useRef(markRead);
  markReadRef.current = markRead;
  const statusRef = useRef(status);
  statusRef.current = status;
  const pendingReadIds = useRef(new Set<string>());
  const markingReadIds = useRef(new Set<string>());
  const processedResponseIds = useRef(new Set<string>());
  const flushPendingReadsRef = useRef<() => void>(() => undefined);
  flushPendingReadsRef.current = () => {
    if (statusRef.current !== "signedIn") return;
    for (const notificationId of pendingReadIds.current) {
      if (markingReadIds.current.has(notificationId)) continue;
      markingReadIds.current.add(notificationId);
      void markReadRef
        .current(notificationId)
        .then(() => pendingReadIds.current.delete(notificationId))
        .catch(() => undefined)
        .finally(() => markingReadIds.current.delete(notificationId));
    }
  };

  useEffect(() => {
    if (status !== "signedIn") return;
    let active = true;
    listNotifications()
      .then((center) => {
        if (active)
          setState((current) => loadSucceeded(current, owner, center));
      })
      .catch((caught) => {
        console.warn("Initial notifications load failed", caught);
        if (active) setState((current) => loadFailed(current, owner));
      });
    const controller = new AbortController();
    const stopReconnect = startSseReconnect({
      connect: (onConnected) =>
        subscribeNotifications(
          () => void refresh(),
          controller.signal,
          onConnected,
        ),
      signal: controller.signal,
      onUnauthorized: handleUnauthorized,
    });
    return () => {
      active = false;
      controller.abort();
      stopReconnect();
    };
  }, [
    handleUnauthorized,
    listNotifications,
    owner,
    refresh,
    status,
    subscribeNotifications,
  ]);

  useEffect(() => {
    if (status === "signedIn") {
      void refreshPushPermission().catch(() => undefined);
    }
  }, [refreshPushPermission, status]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refreshPushPermission().catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [refreshPushPermission]);

  useEffect(() => {
    if (status === "signedIn") flushPendingReadsRef.current();
  }, [status]);

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse) => {
      const responseId = response.notification.request.identifier;
      if (processedResponseIds.current.has(responseId)) return;
      processedResponseIds.current.add(responseId);
      const parsed = pushNotificationDataSchema.safeParse(
        response.notification.request.content.data,
      );
      if (!parsed.success) return;
      const data = parsed.data;
      if (data.notificationId) {
        pendingReadIds.current.add(data.notificationId);
        flushPendingReadsRef.current();
      }
      router.push(notificationTargetPath(data));
    };
    const subscription =
      Notifications.addNotificationResponseReceivedListener(open);
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) open(response);
    });
    return () => subscription.remove();
  }, [router]);

  const markAllRead = useCallback(async () => {
    setState((current) => markedAllRead(current, owner));
    await markNotificationRead({ all: true });
  }, [markNotificationRead, owner]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      unreadChatCount,
      loading,
      error,
      refresh,
      markRead,
      markAllRead,
      pushPermission,
      enablePush,
      refreshPushPermission,
    }),
    [
      error,
      loading,
      markAllRead,
      markRead,
      notifications,
      refresh,
      pushPermission,
      enablePush,
      refreshPushPermission,
      unreadCount,
      unreadChatCount,
    ],
  );
  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context)
    throw new Error(
      "useNotifications debe usarse dentro de NotificationsProvider.",
    );
  return context;
}
