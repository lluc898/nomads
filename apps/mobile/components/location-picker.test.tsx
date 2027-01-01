import {
  translate,
  type TranslationKey,
  type TravelLocation,
} from "@viajeroshub/shared";
import { act, useState } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LocationPicker } from "./location-picker";

const { searchLocations, sendAccessibilityEvent } = vi.hoisted(() => ({
  searchLocations:
    vi.fn<
      (
        query: string,
        options: { includeAnywhere: boolean; locale: string },
      ) => Promise<TravelLocation[]>
    >(),
  sendAccessibilityEvent: vi.fn(),
}));
const t = (key: TranslationKey) => translate("es", key);

vi.mock("@expo/vector-icons", () => ({ Feather: "Feather" }));
vi.mock("react-native", () => ({
  AccessibilityInfo: { sendAccessibilityEvent },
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

const spain: TravelLocation = {
  id: "country:ES",
  kind: "country",
  name: "España",
  subtitle: "País",
  code: "ES",
  countryCode: "ES",
};

function ControlledPicker({
  initialValue,
  onChange,
}: {
  initialValue: TravelLocation | null;
  onChange: (value: TravelLocation | null) => void;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <LocationPicker
      label={t("from")}
      placeholder={t("countryAirport")}
      value={value}
      onChange={(nextValue) => {
        onChange(nextValue);
        setValue(nextValue);
      }}
    />
  );
}

describe("LocationPicker", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    searchLocations.mockReset();
    sendAccessibilityEvent.mockClear();
    root = createRoot({ textComponentTypes: ["Text"] });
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

  function textInput() {
    const [input] = root.container.queryAll(
      (node) => node.type === "TextInput",
    );
    return input;
  }

  async function renderPicker(initialValue: TravelLocation | null = null) {
    const onChange = vi.fn();
    await act(async () => {
      root.render(
        <ControlledPicker initialValue={initialValue} onChange={onChange} />,
      );
    });
    return onChange;
  }

  async function pressChange() {
    const button = textNodes(t("change"))[0]?.parent;
    expect(button?.props.accessibilityRole).toBe("button");
    const onPress = button?.props.onPress as () => void;
    await act(async () => onPress());
  }

  async function blur() {
    const onBlur = textInput()?.props.onBlur as () => void;
    await act(async () => onBlur());
  }

  async function focus() {
    const input = textInput();
    const onFocus = input?.props.onFocus as (event: {
      currentTarget: object | null | undefined;
    }) => void;
    await act(async () => onFocus({ currentTarget: input?.refValue }));
  }

  async function typeQuery(query: string) {
    const changeText = textInput()?.props.onChangeText as (
      text: string,
    ) => void;
    await act(async () => changeText(query));
    await act(async () => vi.runOnlyPendingTimersAsync());
  }

  it("focuses the editor on Change and keeps the selected location after blur", async () => {
    const onChange = await renderPicker(spain);
    searchLocations.mockResolvedValueOnce([france]);

    await pressChange();

    expect(onChange).not.toHaveBeenCalled();
    const input = textInput();
    expect(input?.props.autoFocus).toBe(true);
    expect(input?.props.accessibilityLabel).toBe(t("from"));
    await focus();
    expect(sendAccessibilityEvent).toHaveBeenCalledWith(
      input?.refValue,
      "focus",
    );

    await typeQuery("Fran");
    expect(textNodes(france.name)).toHaveLength(1);

    await blur();
    await act(async () => vi.advanceTimersByTimeAsync(150));
    expect(textNodes(france.name)).toHaveLength(1);
    await act(async () => vi.advanceTimersByTimeAsync(50));

    expect(textInput()).toBeUndefined();
    expect(textNodes(spain.name)).toHaveLength(1);
    expect(textNodes(france.name)).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("applies the new suggestion when the edit blurs just before the tap", async () => {
    const onChange = await renderPicker(spain);
    searchLocations.mockResolvedValueOnce([france]);
    await pressChange();
    await focus();
    await typeQuery("Fran");

    await blur();
    const [suggestion] = root.container.queryAll(
      (node) =>
        node.props.accessibilityLabel === `${france.name}, ${france.subtitle}`,
    );
    const select = suggestion?.props.onPress as () => void;
    await act(async () => select());

    expect(vi.getTimerCount()).toBe(0);
    await act(async () => vi.advanceTimersByTimeAsync(200));
    expect(onChange.mock.calls).toEqual([[france]]);
    expect(textInput()).toBeUndefined();
    expect(textNodes(france.name)).toHaveLength(1);
    expect(textNodes(spain.name)).toHaveLength(0);
  });

  it("cancels the pending blur when the picker unmounts", async () => {
    const onChange = await renderPicker(spain);
    await pressChange();
    await blur();
    expect(vi.getTimerCount()).toBe(1);

    await act(async () => root.render(<></>));

    expect(vi.getTimerCount()).toBe(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("announces a request error and retries the same query", async () => {
    await renderPicker();
    await focus();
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
    await renderPicker();
    await focus();
    searchLocations.mockResolvedValueOnce([]);

    await typeQuery("zzz");

    expect(textNodes(t("noLocations"))).toHaveLength(1);
    expect(textNodes(t("locationsError"))).toHaveLength(0);
    expect(textNodes(t("retry"))).toHaveLength(0);
  });

  it("ignores an older error after the current query succeeds", async () => {
    await renderPicker();
    await focus();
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
