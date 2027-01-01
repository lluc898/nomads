import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TripFiltersModal } from "./trip-filters-modal";

const mocks = vi.hoisted(() => ({ reduceMotion: false }));

vi.mock("react-native", () => ({
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Modal: "Modal",
  Platform: { OS: "ios" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Switch: "Switch",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: "SafeAreaProvider",
  SafeAreaView: "SafeAreaView",
}));
vi.mock("@/lib/i18n-context", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lib/trip-filters", () => ({
  parseTripFilterDraft: () => ({ success: true, data: {} }),
}));
vi.mock("@/lib/use-reduced-motion", () => ({
  useReducedMotion: () => mocks.reduceMotion,
}));

describe("TripFiltersModal reduced motion", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    root = createRoot({ textComponentTypes: ["Text"] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  it.each([
    [false, "slide"],
    [true, "none"],
  ] as const)(
    "uses %s reduced motion on the first render",
    async (reduceMotion, animationType) => {
      mocks.reduceMotion = reduceMotion;
      await act(async () => {
        root.render(
          <TripFiltersModal
            applied={{}}
            onApply={() => undefined}
            onClose={() => undefined}
          />,
        );
      });

      const [modal] = root.container.queryAll((node) => node.type === "Modal");
      expect(modal?.props.animationType).toBe(animationType);
    },
  );
});
