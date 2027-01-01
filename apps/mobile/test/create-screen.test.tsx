import {
  translate,
  type TranslationKey,
  type TravelLocation,
  type TripDateSelection,
} from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CreateScreen from "../app/(tabs)/create";

const mocks = vi.hoisted(() => ({
  createTrip: vi.fn(),
  replace: vi.fn(),
}));
const locale = "es";
const t = (key: TranslationKey, values?: Record<string, string | number>) =>
  translate(locale, key, values);

vi.mock("expo-router", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("@expo/vector-icons", () => ({ Feather: "Feather" }));
vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Platform: { OS: "ios" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
}));
vi.mock("@/components/location-picker", () => ({
  LocationPicker: "LocationPicker",
}));
vi.mock("@/components/travel-date-picker", () => ({
  TravelDatePicker: "TravelDatePicker",
}));
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ createTrip: mocks.createTrip }),
}));
vi.mock("@/lib/i18n-context", () => ({
  useI18n: () => ({ locale, t }),
}));
vi.mock("@/lib/tab-bar-inset", () => ({ useTabBarInset: () => 0 }));
vi.mock("@/lib/use-reduced-motion", () => ({ useReducedMotion: () => false }));
vi.mock("@/lib/trip-search", () => import("../lib/trip-search"));

const origin: TravelLocation = {
  id: "country:ES",
  name: "España",
  kind: "country",
  subtitle: "",
  code: null,
  countryCode: "ES",
};
const destination: TravelLocation = {
  id: "country:FR",
  name: "Francia",
  kind: "country",
  subtitle: "",
  code: null,
  countryCode: "FR",
};
const dates: TripDateSelection = {
  dateMode: "exact",
  departureDate: "2027-06-10",
  returnDate: "2027-06-17",
};

describe("CreateScreen", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.createTrip.mockReset().mockResolvedValue({
      id: "f9c975a6-cdef-4b10-8f9a-29c8f05c4b35",
      slug: "mallorca-paris",
    });
    mocks.replace.mockReset();
    root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<CreateScreen />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  function textNodes() {
    return root.container.queryAll((node) => node.type === "Text");
  }

  async function pressText(label: string) {
    const node = textNodes().find((candidate) =>
      candidate.children.includes(label),
    );
    const button = node?.parent as
      { props: { onPress?: () => void } } | undefined;
    expect(button?.props.onPress).toBeTypeOf("function");
    await act(async () => button?.props.onPress?.());
  }

  async function fillRoute() {
    const pickers = root.container.queryAll(
      (node) => node.type === "LocationPicker",
    );
    await act(async () => {
      pickers[0]?.props.onChange(origin);
      pickers[1]?.props.onChange(destination);
      root.container
        .queryAll((node) => node.type === "TravelDatePicker")[0]
        ?.props.onChange(dates);
    });
  }

  async function goToPublishStep() {
    await fillRoute();
    for (let index = 0; index < 4; index += 1) {
      await pressText(t("next"));
    }
  }

  it("resets the form and opens the created trip after publishing", async () => {
    await goToPublishStep();
    await pressText(t("publishTrip"));

    expect(mocks.createTrip).toHaveBeenCalledOnce();
    expect(mocks.replace).toHaveBeenCalledExactlyOnceWith(
      "/trips/mallorca-paris?published=1",
    );
    expect(
      root.container
        .queryAll((node) => node.type === "View")
        .find((node) => node.props.accessibilityRole === "header")?.props
        .accessibilityLabel,
    ).toContain(t("stepOfTotal", { current: 1, total: 5 }));
    expect(
      root.container
        .queryAll((node) => node.type === "LocationPicker")
        .map((node) => node.props.value),
    ).toEqual([null, null]);
  });

  it("keeps the form and correction action when publishing fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.createTrip.mockRejectedValueOnce({
      errors: { origin: ["trip_origin_required"] },
    });
    await goToPublishStep();
    await pressText(t("publishTrip"));

    expect(mocks.replace).not.toHaveBeenCalled();
    expect(
      root.container
        .queryAll((node) => node.type === "View")
        .find((node) => node.props.accessibilityRole === "header")?.props
        .accessibilityLabel,
    ).toContain(t("stepOfTotal", { current: 5, total: 5 }));
    expect(
      textNodes().some((node) =>
        node.children
          .join("")
          .includes(t("fixStep", { step: t("routeAndDates") })),
      ),
    ).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("marks and announces the missing destination when advancing from the route step", async () => {
    const pickers = root.container.queryAll(
      (node) => node.type === "LocationPicker",
    );
    const focusDestination = vi.fn();
    pickers[1]?.props.inputRef &&
      (pickers[1].props.inputRef.current = { focus: focusDestination });
    await act(async () => pickers[0]?.props.onChange(origin));
    await pressText(t("next"));

    expect(pickers[1]?.props.invalid).toBe(true);
    expect(focusDestination).toHaveBeenCalledOnce();
    const message = textNodes().find((node) =>
      node.children.includes(t("searchMissingDestination")),
    );
    expect(message?.props.accessibilityRole).toBe("alert");
    expect(message?.props.accessibilityLiveRegion).toBe("polite");
  });
});
