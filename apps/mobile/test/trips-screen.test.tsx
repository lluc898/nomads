import {
  translate,
  type TranslationKey,
  type TripCard,
} from "@viajeroshub/shared";
import { act, useEffect, type ReactElement } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import TripsScreen from "../app/(tabs)/trips";

const { listMyTrips } = vi.hoisted(() => ({
  listMyTrips: vi.fn<(locale: string) => Promise<TripCard[]>>(),
}));
const locale = "es";
const t = (key: TranslationKey) => translate(locale, key);
let focused: boolean;

vi.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => {
    const isFocused = focused;
    useEffect(() => {
      if (isFocused) effect();
    }, [effect, isFocused]);
  },
  useRouter: () => ({}),
}));
vi.mock("react-native", () => ({
  RefreshControl: "RefreshControl",
  ScrollView: "ScrollView",
  Text: "Text",
  View: "View",
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
}));
vi.mock("@/components/content-state", () => ({
  CardListSkeleton: "CardListSkeleton",
  EmptyState: "EmptyState",
  ErrorState: "ErrorState",
}));
vi.mock("@/components/trip-card", () => ({ TripCard: "TripCard" }));
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ listMyTrips, profile: { id: "ana" } }),
}));
vi.mock("@/lib/focus-list", () => import("../lib/focus-list"));
vi.mock("@/lib/i18n-context", () => ({ useI18n: () => ({ locale, t }) }));
vi.mock("@/lib/tab-bar-inset", () => ({ useTabBarInset: () => 0 }));
vi.mock("@/lib/use-focus-list", () => import("../lib/use-focus-list"));

const initialTrip: TripCard = {
  id: "palma-paris",
  slug: "palma-paris",
  status: "published",
  origin: "Palma",
  destination: "París",
  dateLabel: "10–17 jun",
  priceFrom: null,
  currency: "EUR",
  availablePlaces: 3,
  visibility: "private",
  viewerRole: "pending",
  tags: [],
  creator: { name: "Ana", initials: "A" },
  publishedLabel: "Hoy",
  tone: "sea",
  destinationImage: null,
};
const updatedTrip: TripCard = {
  ...initialTrip,
  availablePlaces: 2,
  viewerRole: "member",
};

describe("TripsScreen", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    listMyTrips.mockReset().mockResolvedValue([initialTrip]);
    focused = true;
    root = createRoot({ textComponentTypes: ["Text"] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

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

  function cards() {
    return root.container
      .queryAll((node) => node.type === "TripCard")
      .map((node) => node.props.trip);
  }

  it("keeps the initial skeleton and reloads the list when pulled", async () => {
    const initialLoad = Promise.withResolvers<TripCard[]>();
    listMyTrips.mockReturnValueOnce(initialLoad.promise);
    await act(async () => root.render(<TripsScreen />));

    expect(
      root.container.queryAll((node) => node.type === "CardListSkeleton"),
    ).toHaveLength(1);
    expect(refreshControl().refreshing).toBe(false);
    await act(async () => refreshControl().onRefresh());
    expect(listMyTrips).toHaveBeenCalledExactlyOnceWith(locale);

    await act(async () => initialLoad.resolve([initialTrip]));
    const [card] = root.container.queryAll((node) => node.type === "TripCard");
    expect(card?.props.showViewerRole).toBe(true);

    const refresh = Promise.withResolvers<TripCard[]>();
    listMyTrips.mockReturnValueOnce(refresh.promise);
    const { onRefresh } = refreshControl();
    await act(async () => {
      void onRefresh();
      void onRefresh();
    });

    expect(listMyTrips.mock.calls).toEqual([[locale], [locale]]);
    expect(refreshControl()).toMatchObject({
      refreshing: true,
      tintColor: "#0B6EFD",
      colors: ["#0B6EFD"],
    });
    expect(cards()).toEqual([initialTrip]);
    expect(
      root.container.queryAll((node) => node.type === "CardListSkeleton"),
    ).toHaveLength(0);

    await act(async () => refresh.resolve([updatedTrip]));

    expect(cards()).toEqual([updatedTrip]);
    expect(refreshControl().refreshing).toBe(false);
  });

  it("shares a focus reload with pull-to-refresh and keeps cards when it fails", async () => {
    await act(async () => root.render(<TripsScreen />));
    focused = false;
    await act(async () => root.render(<TripsScreen />));

    const focusReload = Promise.withResolvers<TripCard[]>();
    listMyTrips.mockReturnValueOnce(focusReload.promise);
    focused = true;
    await act(async () => root.render(<TripsScreen />));
    await act(async () => {
      void refreshControl().onRefresh();
    });

    expect(listMyTrips.mock.calls).toEqual([[locale], [locale]]);
    expect(refreshControl().refreshing).toBe(true);

    await act(async () => focusReload.reject(new Error("Network unavailable")));

    expect(refreshControl().refreshing).toBe(false);
    expect(cards()).toEqual([initialTrip]);
    const [error] = root.container.queryAll(
      (node) => node.type === "ErrorState",
    );
    expect(error?.props.title).toBe(t("loadError"));
  });
});
