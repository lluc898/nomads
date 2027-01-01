import {
  translate,
  type TranslationKey,
  type TripDetail,
  type TripJoinResult,
  type TripJoinReview,
  type TripJoinReviewResult,
} from "@viajeroshub/shared";
import { act, type ReactElement } from "react";
import type { Alert, Share } from "react-native";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import TripDetailScreen from "../app/trips/[slug]";

const {
  alert,
  announce,
  archiveTrip,
  back,
  canGoBack,
  getTrip,
  joinTrip,
  leaveTrip,
  replace,
  reviewTripJoinRequest,
  share,
} = vi.hoisted(() => ({
  alert: vi.fn<typeof Alert.alert>(),
  announce: vi.fn(),
  archiveTrip: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn<() => boolean>(),
  getTrip: vi.fn<(slug: string, locale: string) => Promise<TripDetail>>(),
  joinTrip: vi.fn<(slug: string) => Promise<TripJoinResult>>(),
  leaveTrip: vi.fn(),
  replace: vi.fn(),
  reviewTripJoinRequest:
    vi.fn<
      (
        slug: string,
        requestId: string,
        action: TripJoinReview["action"],
      ) => Promise<TripJoinReviewResult>
    >(),
  share: vi.fn<typeof Share.share>(),
}));
const publication = vi.hoisted(() => ({
  value: undefined as string | undefined,
}));

const locale = "ca";
const t = (key: TranslationKey, values?: Record<string, string | number>) =>
  translate(locale, key, values);
const availableAt = "2027-06-07T17:30:00.000Z";
const localDateTime = new Intl.DateTimeFormat(locale, {
  dateStyle: "medium",
  timeStyle: "short",
}).format(new Date(availableAt));

vi.mock("expo-router", () => ({
  useRouter: () => ({ back, canGoBack, replace }),
  useLocalSearchParams: () => ({
    slug: "palma-paris",
    published: publication.value,
  }),
}));
vi.mock("@expo/vector-icons", () => ({
  Feather: "Feather",
  MaterialCommunityIcons: "MaterialCommunityIcons",
}));
vi.mock("react-native", () => ({
  AccessibilityInfo: { announceForAccessibilityWithOptions: announce },
  Alert: { alert },
  Image: "Image",
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Linking: {},
  Platform: { OS: "ios" },
  Pressable: "Pressable",
  RefreshControl: "RefreshControl",
  ScrollView: "ScrollView",
  Share: { share },
  StyleSheet: {},
  Text: "Text",
  View: "View",
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
}));
vi.mock("@/components/avatar", () => ({ Avatar: "Avatar" }));
vi.mock(
  "@/components/content-state",
  () => import("../components/content-state"),
);
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    archiveTrip,
    getTrip,
    joinTrip,
    leaveTrip,
    reviewTripJoinRequest,
  }),
}));
vi.mock("@/lib/auth-session", () => import("../lib/auth-session"));
vi.mock("@/lib/config", () => ({ WEB_URL: "https://example.test" }));
vi.mock("@/lib/i18n-context", () => ({ useI18n: () => ({ locale, t }) }));
vi.mock("@/lib/trip-availability", () => import("../lib/trip-availability"));

const detail: TripDetail = {
  id: "48fdfc49-3ae4-4dd6-a053-a05e37bb0692",
  slug: "palma-paris",
  status: "published",
  origin: "Palma",
  destination: "París",
  destinationImage: null,
  departureDate: "2027-06-10",
  returnDate: "2027-06-17",
  returnDateIsPast: false,
  description: "",
  visibility: "private",
  budget: null,
  currency: "EUR",
  maxParticipants: 4,
  availablePlaces: 3,
  isFull: false,
  canViewPrivateContent: false,
  viewerMembershipStatus: "none",
  viewerJoinAvailableAt: null,
  creator: null,
  links: [],
  participants: [],
  pendingRequests: [],
};

const request = {
  id: "14abdd13-a143-473f-a9f1-4151d8aa4f35",
  userId: "2f9eacf4-83d9-4bf8-80db-79720f2a4a89",
  name: "Aina",
  username: "aina",
  image: null,
  requestedAt: availableAt,
};

describe("TripDetailScreen", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.clearAllMocks();
    publication.value = undefined;
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    root = createRoot({ textComponentTypes: ["Text"] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  async function renderTrip(overrides: Partial<TripDetail>) {
    getTrip.mockResolvedValue({ ...detail, ...overrides });
    await act(async () => root.render(<TripDetailScreen />));
  }

  function texts() {
    return root.container.queryAll((node) => node.type === "Text");
  }

  function buttonWithText(label: string) {
    return texts().find(
      (node) =>
        node.parent?.props.accessibilityRole === "button" &&
        node.children.includes(label),
    )?.parent;
  }

  function refreshControl() {
    const [scrollView] = root.container.queryAll(
      (node) => node.type === "ScrollView",
    );
    const control = scrollView?.props.refreshControl as ReactElement<{
      onRefresh: () => Promise<void>;
      refreshing: boolean;
      tintColor: string;
      colors: string[];
    }>;
    expect(control?.type).toBe("RefreshControl");
    return control.props;
  }

  async function refreshFromScroll() {
    await act(async () => refreshControl().onRefresh());
  }

  it("announces the published success when opened with the one-time marker", async () => {
    publication.value = "1";
    await renderTrip({});

    const success = texts().find((node) =>
      node.children.includes(t("tripPublished")),
    );
    expect(success?.props.accessibilityLiveRegion).toBe("polite");
    expect(success?.props.className).toContain("text-green-700");
    expect(announce).toHaveBeenCalledWith(t("tripPublished"), {
      queue: true,
    });
  });

  function joinButtons() {
    return texts().filter(
      (node) =>
        node.parent?.props.accessibilityRole === "button" &&
        node.children.some(
          (text) => text === t("joinTrip") || text === t("requestToJoin"),
        ),
    );
  }

  it.each([
    ["HTTP status", { status: 404 }],
    ["API code", { code: "trip_not_found" }],
  ])(
    "offers exploration and back without retry for a missing trip (%s)",
    async (_, fields) => {
      getTrip.mockRejectedValueOnce(
        Object.assign(new Error("Missing trip"), fields),
      );
      await act(async () => root.render(<TripDetailScreen />));

      expect(texts().map((node) => node.children.join(""))).toContain(
        "Aquest viatge no existeix o ja no està disponible",
      );
      expect(buttonWithText(t("retry"))).toBeUndefined();
      const explore = buttonWithText(t("explore"));
      const backButton = buttonWithText(t("back"));
      expect(explore).toBeDefined();
      expect(backButton).toBeDefined();

      await act(async () => explore?.props.onPress());
      expect(replace).toHaveBeenCalledExactlyOnceWith("/(tabs)");

      canGoBack.mockReturnValueOnce(true);
      await act(async () => backButton?.props.onPress());
      expect(back).toHaveBeenCalledOnce();

      canGoBack.mockReturnValueOnce(false);
      await act(async () => backButton?.props.onPress());
      expect(replace).toHaveBeenCalledTimes(2);
      expect(replace).toHaveBeenLastCalledWith("/(tabs)");
    },
  );

  it("shows a retryable error after a network failure and loads on retry", async () => {
    getTrip.mockRejectedValueOnce(new TypeError("Network request failed"));
    getTrip.mockResolvedValueOnce(detail);
    await act(async () => root.render(<TripDetailScreen />));

    expect(
      texts().find((node) => node.children.includes(t("loadError")))?.parent
        ?.props.accessibilityRole,
    ).toBe("alert");
    const retry = buttonWithText(t("retry"));
    expect(retry).toBeDefined();
    expect(buttonWithText(t("explore"))).toBeUndefined();

    await act(async () => retry?.props.onPress());
    expect(getTrip).toHaveBeenCalledTimes(2);
    expect(buttonWithText(t("retry"))).toBeUndefined();
    expect(texts().map((node) => node.children.join(""))).toContain(
      t("tripTo", { destination: detail.destination }),
    );
  });

  it("shows the missing trip state if a loaded trip disappears on refresh", async () => {
    await renderTrip({});
    getTrip.mockRejectedValueOnce(
      Object.assign(new Error("Missing trip"), { status: 404 }),
    );

    await refreshFromScroll();

    expect(texts().map((node) => node.children.join(""))).toContain(
      t("tripNotFound"),
    );
    expect(buttonWithText(t("retry"))).toBeUndefined();
    expect(
      root.container.queryAll((node) => node.type === "ScrollView"),
    ).toHaveLength(0);
  });

  it("shows a translated alert when native sharing fails", async () => {
    await renderTrip({});
    share.mockRejectedValueOnce(new Error("Share failed"));
    const [shareButton] = root.container.queryAll(
      (node) =>
        node.props.accessibilityRole === "button" &&
        node.props.accessibilityLabel === t("shareTrip"),
    );
    expect(shareButton).toBeDefined();

    await act(async () => shareButton?.props.onPress());

    const title = t("tripTo", { destination: detail.destination });
    const url = `https://example.test/viajes/${detail.slug}`;
    expect(share).toHaveBeenCalledExactlyOnceWith({
      title,
      message: `${title}\n${url}`,
      url,
    });
    expect(alert).toHaveBeenCalledExactlyOnceWith(
      "No s’ha pogut compartir el viatge.",
      undefined,
      [{ text: t("close") }],
    );
  });

  it.each([
    ["rejected", "private", "requestRejected"],
    ["left", "public", "youLeftTrip"],
  ] as const)(
    "shows the %s status and local availability instead of a join button",
    async (viewerMembershipStatus, visibility, message) => {
      await renderTrip({
        viewerMembershipStatus,
        visibility,
        viewerJoinAvailableAt: availableAt,
      });

      const renderedTexts = texts().map((node) => node.children.join(""));
      expect(renderedTexts).toContain(t(message));
      expect(renderedTexts).toContain(
        `${t("joinAvailableFrom")} ${localDateTime}`,
      );
      expect(joinButtons()).toHaveLength(0);
    },
  );

  it.each([
    ["rejected", "private", "requestToJoin"],
    ["left", "public", "joinTrip"],
  ] as const)(
    "restores the join button when the %s cooldown has expired",
    async (viewerMembershipStatus, visibility, label) => {
      await renderTrip({
        viewerMembershipStatus,
        visibility,
        viewerJoinAvailableAt: null,
      });

      const buttons = joinButtons();
      expect(buttons).toHaveLength(1);
      expect(buttons[0]?.children).toContain(t(label));
      expect(buttons[0]?.parent?.props.disabled).toBe(false);
    },
  );

  it("keeps the join success and trip details when the refresh fails", async () => {
    await renderTrip({});
    joinTrip.mockResolvedValueOnce({ status: "pending" });
    getTrip.mockRejectedValueOnce(new Error("Network unavailable"));

    await act(async () => joinButtons()[0]?.parent?.props.onPress());

    expect(joinTrip).toHaveBeenCalledExactlyOnceWith(detail.slug);
    expect(getTrip).toHaveBeenCalledTimes(2);
    const renderedTexts = texts();
    const messages = renderedTexts.map((node) => node.children.join(""));
    expect(messages).toContain(t("requestSent"));
    expect(messages).not.toContain(t("unexpectedError"));
    const success = renderedTexts.find((node) =>
      node.children.includes(t("requestSent")),
    );
    expect(success?.props.accessibilityLiveRegion).toBe("polite");
    expect(success?.props.accessibilityRole).toBeUndefined();
    expect(success?.props.className).toContain("text-green-700");
    expect(announce).toHaveBeenCalledExactlyOnceWith(t("requestSent"), {
      queue: true,
    });
    expect(joinButtons()[0]?.parent?.props.disabled).toBe(false);

    getTrip.mockResolvedValueOnce({
      ...detail,
      viewerMembershipStatus: "pending",
    });
    await refreshFromScroll();

    expect(getTrip).toHaveBeenCalledTimes(3);
    const refreshedMessages = texts().map((node) => node.children.join(""));
    expect(refreshedMessages).toContain(t("requestPending"));
    expect(refreshedMessages).toContain(t("requestSent"));
  });

  it("shows a real join failure as an error alert without refreshing", async () => {
    await renderTrip({});
    joinTrip.mockRejectedValueOnce({ code: "trip_full" });

    await act(async () => joinButtons()[0]?.parent?.props.onPress());

    const error = texts().find((node) => node.children.includes(t("tripFull")));
    expect(error?.props.accessibilityRole).toBe("alert");
    expect(error?.props.accessibilityLiveRegion).toBe("polite");
    expect(error?.props.className).toContain("text-red-700");
    expect(announce).toHaveBeenCalledExactlyOnceWith(t("tripFull"), {
      queue: true,
    });
    expect(getTrip).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["accept", "approved", "Sol·licitud acceptada."],
    ["reject", "rejected", "Sol·licitud rebutjada."],
  ] as const)(
    "shows the translated confirmation when the owner chooses %s",
    async (action, status, message) => {
      await renderTrip({
        viewerMembershipStatus: "owner",
        pendingRequests: [request],
      });
      reviewTripJoinRequest.mockResolvedValueOnce({ status });
      getTrip.mockResolvedValueOnce({
        ...detail,
        viewerMembershipStatus: "owner",
      });

      const reviewButton = texts().find(
        (node) =>
          node.parent?.props.accessibilityRole === "button" &&
          node.children.includes(t(action)),
      );
      await act(async () => reviewButton?.parent?.props.onPress());

      expect(reviewTripJoinRequest).toHaveBeenCalledExactlyOnceWith(
        detail.slug,
        request.id,
        action,
      );
      expect(texts().map((node) => node.children.join(""))).toContain(message);
    },
  );

  it("loads new requests on pull without replacing the detail or duplicating the fetch", async () => {
    await renderTrip({ viewerMembershipStatus: "owner" });
    const refresh = Promise.withResolvers<TripDetail>();
    getTrip.mockReturnValueOnce(refresh.promise);

    const { onRefresh } = refreshControl();
    await act(async () => {
      void onRefresh();
      void onRefresh();
    });

    expect(getTrip.mock.calls).toEqual([
      [detail.slug, locale],
      [detail.slug, locale],
    ]);
    expect(refreshControl()).toMatchObject({
      refreshing: true,
      tintColor: "#0B6EFD",
      colors: ["#0B6EFD"],
    });
    expect(
      texts().some((node) => node.children.includes(t("alreadyMember"))),
    ).toBe(true);
    expect(
      root.container.queryAll((node) => node.type === "DetailSkeleton"),
    ).toHaveLength(0);

    await act(async () => {
      refresh.resolve({
        ...detail,
        viewerMembershipStatus: "owner",
        pendingRequests: [request],
      });
    });

    expect(refreshControl().refreshing).toBe(false);
    expect(texts().some((node) => node.children.includes(request.name))).toBe(
      true,
    );
  });

  it("announces a manual refresh failure and clears it after a successful retry", async () => {
    await renderTrip({});
    getTrip.mockRejectedValueOnce(new Error("Network unavailable"));

    await refreshFromScroll();

    expect(getTrip).toHaveBeenNthCalledWith(2, detail.slug, locale);
    expect(refreshControl().refreshing).toBe(false);
    expect(
      texts().some((node) =>
        node.children.includes(
          t("tripTo", { destination: detail.destination }),
        ),
      ),
    ).toBe(true);
    expect(
      root.container.queryAll((node) => node.type === "ErrorState"),
    ).toHaveLength(0);

    const message = t("tripRefreshError");
    const error = texts().find((node) => node.children.includes(message));
    expect(error?.props.accessibilityRole).toBe("alert");
    expect(error?.props.accessibilityLiveRegion).toBe("polite");
    expect(error?.props.className).toContain("text-red-700");
    expect(announce).toHaveBeenCalledExactlyOnceWith(message, { queue: true });
    expect(joinButtons()[0]?.parent?.props.disabled).toBe(false);

    await refreshFromScroll();

    const liveRegion = texts().find(
      (node) => node.props.accessibilityLiveRegion === "polite",
    );
    expect(getTrip).toHaveBeenCalledTimes(3);
    expect(liveRegion?.children).toHaveLength(0);
    expect(liveRegion?.props.className).toBe("h-0");
    expect(liveRegion?.props.accessibilityRole).toBeUndefined();
  });

  it.each([
    ["owner", "closeTrip", "closeTripConfirm"],
    ["approved", "leaveTrip", "leaveTripConfirm"],
  ] as const)(
    "dismisses the %s trip confirmation with the translated Cancel button",
    async (viewerMembershipStatus, action, confirmMessage) => {
      await renderTrip({ viewerMembershipStatus });

      const actionLabel = texts().find(
        (node) =>
          node.parent?.props.accessibilityRole === "button" &&
          node.children.includes(t(action)),
      );
      await act(async () => actionLabel?.parent?.props.onPress());

      expect(alert).toHaveBeenCalledExactlyOnceWith(
        t(action),
        t(confirmMessage),
        expect.arrayContaining([
          expect.objectContaining({ text: t(action), style: "destructive" }),
        ]),
      );

      const cancelButton = alert.mock.calls[0]?.[2]?.find(
        (button) => button.style === "cancel",
      );
      expect(cancelButton?.text).toBe(t("cancel"));
      expect(cancelButton?.text).not.toBe(t("close"));

      await act(async () => cancelButton?.onPress?.());

      expect(cancelButton).not.toHaveProperty("onPress");
      expect(archiveTrip).not.toHaveBeenCalled();
      expect(leaveTrip).not.toHaveBeenCalled();
    },
  );
});
