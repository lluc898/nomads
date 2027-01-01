import type { AppNotification, NotificationCenter } from "@viajeroshub/shared";

/**
 * Notification center of one `owner` (the signed-in user's id, or null without
 * a session). Every change names the owner that asked for it and is dropped if
 * the state belongs to someone else, so late responses never cross accounts.
 */
export type NotificationsState = {
  owner: string | null;
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  error: boolean;
};

export function emptyNotifications(owner: string | null): NotificationsState {
  return {
    owner,
    notifications: [],
    unreadCount: 0,
    loading: true,
    error: false,
  };
}

/** Count only unread chat notifications for the Messages tab badge. */
export function unreadChatCount(notifications: AppNotification[]): number {
  return notifications.filter(
    (notification) =>
      notification.type === "chat_message" && !notification.isRead,
  ).length;
}

/** What `owner` may see: nothing that was loaded for another one. */
export function notificationsFor(
  state: NotificationsState,
  owner: string | null,
): NotificationsState {
  return state.owner === owner ? state : emptyNotifications(owner);
}

function update(
  state: NotificationsState,
  owner: string | null,
  changes: (current: NotificationsState) => Partial<NotificationsState>,
): NotificationsState {
  return state.owner === owner ? { ...state, ...changes(state) } : state;
}

export function refreshStarted(
  state: NotificationsState,
  owner: string | null,
) {
  return update(state, owner, () => ({ error: false }));
}

export function loadSucceeded(
  state: NotificationsState,
  owner: string | null,
  center: NotificationCenter,
) {
  return update(state, owner, () => ({
    notifications: center.notifications,
    unreadCount: center.unreadCount,
    loading: false,
    error: false,
  }));
}

export function loadFailed(state: NotificationsState, owner: string | null) {
  return update(state, owner, () => ({ loading: false, error: true }));
}

export function markedRead(
  state: NotificationsState,
  owner: string | null,
  notificationId: string,
) {
  return update(state, owner, ({ notifications, unreadCount }) => {
    const wasUnread = notifications.some(
      (item) => item.id === notificationId && !item.isRead,
    );
    return {
      notifications: notifications.map((item) =>
        item.id === notificationId ? { ...item, isRead: true } : item,
      ),
      unreadCount: wasUnread ? Math.max(0, unreadCount - 1) : unreadCount,
    };
  });
}

export function markedAllRead(state: NotificationsState, owner: string | null) {
  return update(state, owner, ({ notifications }) => ({
    notifications: notifications.map((item) => ({ ...item, isRead: true })),
    unreadCount: 0,
  }));
}
