import {
  translate,
  type TranslationKey,
  type TripDetail,
} from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import TripDetailScreen from "../app/trips/[slug]";

const { getTrip } = vi.hoisted(() => ({
  getTrip: vi.fn<() => Promise<TripDetail>>(),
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
  useRouter: () => ({}),
  useLocalSearchParams: () => ({ slug: "palma-paris" }),
}));
vi.mock("@expo/vector-icons", () => ({
  Feather: "Feather",
  MaterialCommunityIcons: "MaterialCommunityIcons",
}));
vi.mock("react-native", () => ({
  Alert: {},
  Image: "Image",
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Linking: {},
  Platform: { OS: "ios" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Share: {},
  StyleSheet: {},
  Text: "Text",
  View: "View",
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
}));
vi.mock("@/components/avatar", () => ({ Avatar: "Avatar" }));
vi.mock("@/components/content-state", () => ({
  DetailSkeleton: "DetailSkeleton",
  ErrorState: "ErrorState",
}));
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ getTrip }) }));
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

describe("TripDetailScreen join cooldown", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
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
});
