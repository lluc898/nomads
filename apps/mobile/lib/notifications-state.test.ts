import type { AppNotification } from "@viajeroshub/shared";
import { describe, expect, it } from "vitest";

import {
  emptyNotifications,
  loadFailed,
  loadSucceeded,
  markedAllRead,
  markedRead,
  notificationsFor,
  refreshStarted,
  unreadChatCount,
} from "./notifications-state";

const unread = { id: "one", isRead: false } as AppNotification;
const center = { notifications: [unread], unreadCount: 3 };
const ana = loadSucceeded(emptyNotifications("ana"), "ana", center);

describe("notifications state", () => {
  it("loads and refreshes for its own user", () => {
    expect(ana).toMatchObject({ unreadCount: 3, loading: false });
    const failed = loadFailed(ana, "ana");
    expect(failed).toMatchObject({ unreadCount: 3, error: true });
    expect(refreshStarted(failed, "ana").error).toBe(false);
    expect(
      loadSucceeded(failed, "ana", { notifications: [], unreadCount: 0 }),
    ).toMatchObject({ notifications: [], unreadCount: 0, error: false });
  });

  it("marks one or all as read", () => {
    const read = markedRead(ana, "ana", "one");
    expect(read.notifications[0]?.isRead).toBe(true);
    expect(read.unreadCount).toBe(2);
    expect(markedRead(read, "ana", "one").unreadCount).toBe(2);
    expect(markedAllRead(ana, "ana")).toMatchObject({
      unreadCount: 0,
      notifications: [{ id: "one", isRead: true }],
    });
  });

  it("shows nothing of another account or after signing out", () => {
    expect(notificationsFor(ana, "ana")).toBe(ana);
    for (const owner of ["bea", null])
      expect(notificationsFor(ana, owner)).toEqual({
        owner,
        notifications: [],
        unreadCount: 0,
        loading: true,
        error: false,
      });
  });

  it("drops late changes of the previous account", () => {
    const bea = emptyNotifications("bea");
    expect(loadSucceeded(bea, "ana", center)).toBe(bea);
    expect(loadFailed(bea, "ana")).toBe(bea);
    expect(refreshStarted(bea, "ana")).toBe(bea);
    expect(markedRead(bea, "ana", "one")).toBe(bea);
    expect(markedAllRead(bea, "ana")).toBe(bea);
  });

  it("counts only unread chat messages for the Messages badge", () => {
    const notifications = [
      { id: "join", type: "join_request", isRead: false },
      { id: "chat-unread", type: "chat_message", isRead: false },
      { id: "chat-read", type: "chat_message", isRead: true },
    ] as AppNotification[];

    expect(unreadChatCount(notifications)).toBe(1);
  });
});
