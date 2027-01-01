import type { AppNotification } from "@viajeroshub/shared";
import { translate, type TranslationKey } from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NotificationsScreen from "../app/notifications";

const { reviewTripJoinRequest, markRead } = vi.hoisted(() => ({
  reviewTripJoinRequest: vi.fn(),
  markRead: vi.fn(),
}));

const locale = "es";
const t = (key: TranslationKey) => translate(locale, key);
const notification: AppNotification = {
  id: "notification-1",
  type: "join_request",
  tripSlug: "mallorca-paris",
  tripTitle: "Mallorca a París",
  actorName: "Ana",
  actorUsername: null,
  actorImage: null,
  requestId: "request-1",
  preview: null,
  isRead: false,
  createdAt: "2026-10-27T12:00:00.000Z",
};

vi.mock("expo-router", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));
vi.mock("react-native", () => ({
  Pressable: "Pressable",
  RefreshControl: "RefreshControl",
  ScrollView: "ScrollView",
  Text: "Text",
  View: "View",
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
}));
vi.mock("@expo/vector-icons", () => ({ Feather: "Feather" }));
vi.mock("@/components/avatar", () => ({ Avatar: "Avatar" }));
vi.mock("@/components/content-state", () => ({
  ErrorState: "ErrorState",
  RowsSkeleton: "RowsSkeleton",
}));
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ reviewTripJoinRequest }),
}));
vi.mock("@/lib/i18n-context", () => ({ useI18n: () => ({ locale, t }) }));
vi.mock("@/lib/notifications-context", () => ({
  useNotifications: () => ({
    notifications: [notification],
    unreadCount: 1,
    loading: false,
    error: false,
    refresh: vi.fn(),
    markRead,
    markAllRead: vi.fn(),
  }),
}));

describe("NotificationsScreen review feedback", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    reviewTripJoinRequest.mockReset();
    markRead.mockReset().mockResolvedValue(undefined);
    root = createRoot({ textComponentTypes: ["Text"] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  async function renderScreen() {
    await act(async () => root.render(<NotificationsScreen />));
  }

  function textNodes(text: string) {
    return root.container.queryAll(
      (node) => node.type === "Text" && node.children.includes(text),
    );
  }

  function reviewButtons() {
    return root.container.queryAll(
      (node) =>
        node.type === "Pressable" &&
        node.props.accessibilityState !== undefined,
    );
  }

  function acceptButton() {
    const acceptText = textNodes(t("accept"))[0];
    return acceptText?.parent;
  }

  function rejectButton() {
    const rejectText = textNodes(t("reject"))[0];
    return rejectText?.parent;
  }

  it("shows a translated alert and hides buttons when the request is no longer actionable", async () => {
    reviewTripJoinRequest.mockRejectedValueOnce(
      Object.assign(new Error("request no longer pending"), {
        status: 404,
        code: "request_not_found",
      }),
    );
    await renderScreen();

    await act(async () => acceptButton()?.props.onPress());

    const [alert] = textNodes(t("apiErrorRequestNotFound"));
    expect(alert?.props).toMatchObject({
      accessibilityRole: "alert",
      accessibilityLiveRegion: "polite",
    });
    expect(reviewButtons()).toHaveLength(0);
    expect(reviewTripJoinRequest).toHaveBeenCalledExactlyOnceWith(
      notification.tripSlug,
      notification.requestId,
      "accept",
    );
  });

  it("keeps Reject available after accept fails because the trip is full", async () => {
    reviewTripJoinRequest
      .mockRejectedValueOnce(
        Object.assign(new Error("trip full"), {
          status: 409,
          code: "trip_full",
        }),
      )
      .mockResolvedValueOnce({ status: "rejected" });
    await renderScreen();

    await act(async () => acceptButton()?.props.onPress());

    expect(textNodes(t("tripFull"))).toHaveLength(1);
    expect(reviewButtons()).toHaveLength(1);
    await act(async () => rejectButton()?.props.onPress());

    expect(textNodes(t("requestRejectedSuccess"))).toHaveLength(1);
    expect(reviewButtons()).toHaveLength(0);
    expect(reviewTripJoinRequest).toHaveBeenNthCalledWith(
      2,
      notification.tripSlug,
      notification.requestId,
      "reject",
    );
  });

  it("keeps review buttons for a transient API failure", async () => {
    reviewTripJoinRequest.mockRejectedValueOnce(
      Object.assign(new Error("server error"), {
        status: 500,
        code: "unexpected_error",
      }),
    );
    await renderScreen();

    await act(async () => acceptButton()?.props.onPress());

    expect(textNodes(t("unexpectedError"))).toHaveLength(1);
    expect(reviewButtons()).toHaveLength(2);
  });

  it("shows the translated success result and does not turn a mark-read failure into a review error", async () => {
    reviewTripJoinRequest.mockResolvedValueOnce({ status: "approved" });
    markRead.mockRejectedValueOnce(new Error("read marker failed"));
    await renderScreen();

    await act(async () => acceptButton()?.props.onPress());
    await act(async () => Promise.resolve());

    expect(textNodes(t("requestAccepted"))).toHaveLength(1);
    expect(textNodes(t("unexpectedError"))).toHaveLength(0);
    expect(reviewButtons()).toHaveLength(0);
  });
});
