import {
  translate,
  type TranslationKey,
  type TravelLocation,
} from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LocationPicker } from "./location-picker";

const { searchLocations } = vi.hoisted(() => ({
  searchLocations:
    vi.fn<
      (
        query: string,
        options: { includeAnywhere: boolean; locale: string },
      ) => Promise<TravelLocation[]>
    >(),
}));
const t = (key: TranslationKey) => translate("es", key);

vi.mock("@expo/vector-icons", () => ({ Feather: "Feather" }));
vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Pressable: "Pressable",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));
vi.mock("@/lib/api", () => ({ api: { searchLocations } }));
vi.mock("@/lib/i18n-context", () => ({ useI18n: () => ({ locale: "es", t }) }));

const france: TravelLocation = {
  id: "country:FR",
  kind: "country",
  name: "Francia",
  subtitle: "País",
  code: "FR",
  countryCode: "FR",
};

describe("LocationPicker", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    searchLocations.mockReset();
    root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => {
      root.render(
        <LocationPicker
          label={t("from")}
          placeholder={t("countryAirport")}
          value={null}
          onChange={vi.fn()}
        />,
      );
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function textNodes(text: string) {
    return root.container.queryAll(
      (node) => node.type === "Text" && node.children.includes(text),
    );
  }

  async function typeQuery(query: string) {
    const [input] = root.container.queryAll(
      (node) => node.type === "TextInput",
    );
    const changeText = input?.props.onChangeText as (text: string) => void;
    await act(async () => changeText(query));
    await act(async () => vi.runOnlyPendingTimersAsync());
  }

  it("announces a request error and retries the same query", async () => {
    searchLocations.mockRejectedValueOnce(new Error("Network error"));
    searchLocations.mockResolvedValueOnce([france]);

    await typeQuery("Fran");

    expect(
      textNodes(t("locationsError"))[0]?.props.accessibilityLiveRegion,
    ).toBe("polite");
    expect(textNodes(t("noLocations"))).toHaveLength(0);
    const retry = textNodes(t("retry"))[0]?.parent;
    expect(retry?.props.accessibilityRole).toBe("button");
    const onPress = retry?.props.onPress as () => void;
    await act(async () => onPress());
    await act(async () => vi.runOnlyPendingTimersAsync());

    expect(searchLocations.mock.calls).toEqual([
      ["Fran", { includeAnywhere: false, locale: "es" }],
      ["Fran", { includeAnywhere: false, locale: "es" }],
    ]);
    expect(textNodes(france.name)).toHaveLength(1);
    expect(textNodes(t("locationsError"))).toHaveLength(0);
  });

  it("shows the empty message for a successful empty response", async () => {
    searchLocations.mockResolvedValueOnce([]);

    await typeQuery("zzz");

    expect(textNodes(t("noLocations"))).toHaveLength(1);
    expect(textNodes(t("locationsError"))).toHaveLength(0);
    expect(textNodes(t("retry"))).toHaveLength(0);
  });

  it("ignores an older error after the current query succeeds", async () => {
    const olderResponse = Promise.withResolvers<TravelLocation[]>();
    searchLocations.mockReturnValueOnce(olderResponse.promise);
    searchLocations.mockResolvedValueOnce([france]);

    await typeQuery("zzz");
    await typeQuery("Fran");
    await act(async () => olderResponse.reject(new Error("Network error")));

    expect(textNodes(france.name)).toHaveLength(1);
    expect(textNodes(t("locationsError"))).toHaveLength(0);
  });
});
