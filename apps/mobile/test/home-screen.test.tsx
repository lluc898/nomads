import type { createApiClient } from "@viajeroshub/api-client";
import {
  translate,
  type SupportedLocale,
  type TranslationKey,
  type TripCardPage,
} from "@viajeroshub/shared";
import { act, type ReactElement } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomeScreen from "../app/(tabs)/index";

const { listTrips } = vi.hoisted(() => ({
  listTrips: vi.fn<ReturnType<typeof createApiClient>["listTrips"]>(),
}));
const t = (key: TranslationKey) => translate("es", key);
const translateInEnglish = (key: TranslationKey) => translate("en", key);
let locale: SupportedLocale;

vi.mock("expo-router", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("react-native", () => ({
  Pressable: "Pressable",
  RefreshControl: "RefreshControl",
  ScrollView: "ScrollView",
  Text: "Text",
  useWindowDimensions: () => ({ width: 400 }),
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
vi.mock("@/components/home-search", () => ({ HomeSearch: "HomeSearch" }));
vi.mock("@/components/language-selector", () => ({
  LanguageSelector: "LanguageSelector",
}));
vi.mock("@/components/notification-bell", () => ({
  NotificationBell: "NotificationBell",
}));
vi.mock("@/components/trip-card", () => ({ TripCard: "TripCard" }));
vi.mock("@/lib/api", () => ({ api: { listTrips } }));
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ profile: null }) }));
vi.mock("@/lib/featured-trips", () => import("../lib/featured-trips"));
vi.mock("@/lib/i18n-context", () => ({
  useI18n: () => ({ locale, t: locale === "en" ? translateInEnglish : t }),
}));
vi.mock("@/lib/tab-bar-inset", () => ({ useTabBarInset: () => 0 }));
vi.mock("@/lib/use-reduced-motion", () => ({ useReducedMotion: () => false }));

function featuredPage(id: string): TripCardPage {
  return {
    items: [
      {
        id,
        slug: id,
        status: "published",
        origin: "Barcelona",
        destination: "Paris",
        dateLabel: "12–17 June",
        priceFrom: null,
        currency: "EUR",
        availablePlaces: 2,
        visibility: "public",
        tags: [],
        creator: { name: "Alex", initials: "A" },
        publishedLabel: "Today",
        tone: "sea",
        destinationImage: null,
      },
    ],
    nextCursor: null,
    total: null,
  };
}

const initialPage = featuredPage("initial-trip");
const updatedPage = featuredPage("updated-trip");

describe("HomeScreen featured trips", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    listTrips.mockReset().mockResolvedValueOnce(initialPage);
    locale = "es";
    root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<HomeScreen />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  function refreshControl() {
    const [scrollView] = root.container.queryAll(
      (node) => node.type === "ScrollView" && !node.props.horizontal,
    );
    const control = scrollView?.props.refreshControl as ReactElement<{
      onRefresh: () => void;
      refreshing: boolean;
      tintColor: string;
    }>;
    expect(control?.type).toBe("RefreshControl");
    return control.props;
  }

  function cards() {
    return root.container
      .queryAll((node) => node.type === "TripCard")
      .map((node) => node.props.trip);
  }

  function retryButtons() {
    return root.container
      .queryAll(
        (node) => node.type === "Text" && node.children.includes(t("retry")),
      )
      .map((node) => node.parent);
  }

  it("keeps cards while refreshing, shows Retry on failure and clears the error after a successful refresh", async () => {
    const failedRefresh = Promise.withResolvers<TripCardPage>();
    listTrips.mockReturnValueOnce(failedRefresh.promise);

    await act(async () => refreshControl().onRefresh());

    expect(listTrips.mock.calls).toEqual([
      [{ locale: "es", limit: 3 }],
      [{ locale: "es", limit: 3 }],
    ]);
    expect(refreshControl()).toMatchObject({
      refreshing: true,
      tintColor: "#0B6EFD",
    });
    expect(cards()).toEqual(initialPage.items);

    await act(async () => failedRefresh.reject(new Error("Network error")));

    expect(refreshControl().refreshing).toBe(false);
    expect(retryButtons()).toHaveLength(1);
    expect(retryButtons()[0]?.props.accessibilityRole).toBe("button");

    const successfulRefresh = Promise.withResolvers<TripCardPage>();
    listTrips.mockReturnValueOnce(successfulRefresh.promise);

    await act(async () => refreshControl().onRefresh());

    expect(retryButtons()).toHaveLength(1);
    expect(refreshControl().refreshing).toBe(true);

    await act(async () => successfulRefresh.resolve(updatedPage));

    expect(retryButtons()).toHaveLength(0);
    expect(cards()).toEqual(updatedPage.items);
    expect(refreshControl().refreshing).toBe(false);
  });

  it("ignores a refresh that finishes after the locale changes", async () => {
    const previousLocaleRefresh = Promise.withResolvers<TripCardPage>();
    listTrips.mockReturnValueOnce(previousLocaleRefresh.promise);
    await act(async () => refreshControl().onRefresh());

    listTrips.mockResolvedValueOnce(updatedPage);
    locale = "en";
    await act(async () => root.render(<HomeScreen />));
    await act(async () => previousLocaleRefresh.resolve(initialPage));

    expect(listTrips).toHaveBeenLastCalledWith({ locale: "en", limit: 3 });
    expect(cards()).toEqual(updatedPage.items);
    expect(refreshControl().refreshing).toBe(false);
  });
});
