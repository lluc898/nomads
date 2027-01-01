import {
  translate,
  type TranslationKey,
  type TripDetail,
} from "@viajeroshub/shared";
import { act } from "react";
import type { Alert } from "react-native";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import TripDetailScreen from "../app/trips/[slug]";

const { alert, archiveTrip, getTrip, leaveTrip } = vi.hoisted(() => ({
  alert: vi.fn<typeof Alert.alert>(),
  archiveTrip: vi.fn(),
  getTrip: vi.fn<() => Promise<TripDetail>>(),
  leaveTrip: vi.fn(),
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
  Alert: { alert },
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
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ archiveTrip, getTrip, leaveTrip }),
}));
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

describe("TripDetailScreen", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.clearAllMocks();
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
