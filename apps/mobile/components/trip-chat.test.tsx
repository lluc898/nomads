import {
  translate,
  type ChatMessage,
  type TranslationKey,
  type TripChat as TripChatPayload,
} from "@viajeroshub/shared";
import { act, createElement, useImperativeHandle, type Ref } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TripChat } from "./trip-chat";

const scrollToEnd = vi.fn<(options: { animated: boolean }) => void>();
const { getTripChat, setTripNotificationPreferences } = vi.hoisted(() => ({
  getTripChat: vi.fn<() => Promise<TripChatPayload>>(),
  setTripNotificationPreferences: vi.fn(),
}));
const readReduceMotion = vi.fn<() => Promise<boolean>>();
const removeReduceMotionListener = vi.fn();
let onReduceMotionChanged: (enabled: boolean) => void;
let onNewMessages: () => void;

vi.mock("expo-router", () => ({ useRouter: () => ({}) }));
vi.mock("@expo/vector-icons", () => ({ Feather: "Feather" }));
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
vi.mock("react-native", () => ({
  AccessibilityInfo: {
    addEventListener: (
      event: string,
      handler: typeof onReduceMotionChanged,
    ) => {
      expect(event).toBe("reduceMotionChanged");
      onReduceMotionChanged = handler;
      return { remove: removeReduceMotionListener };
    },
    announceForAccessibility: vi.fn(),
    isReduceMotionEnabled: () => readReduceMotion(),
  },
  ActivityIndicator: "ActivityIndicator",
  Keyboard: { addListener: () => ({ remove: vi.fn() }) },
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Platform: { OS: "ios" },
  Pressable: "Pressable",
  ScrollView: ({
    ref,
    ...props
  }: {
    ref: Ref<{ scrollToEnd: typeof scrollToEnd }>;
    children?: React.ReactNode;
  }) => {
    useImperativeHandle(ref, () => ({ scrollToEnd }), []);
    return createElement("ScrollView", props);
  },
  Text: "Text",
  TextInput: "TextInput",
  useWindowDimensions: () => ({ height: 800 }),
  View: "View",
}));
vi.mock("@/components/chat-timeline", () => ({ ChatTimeline: "ChatTimeline" }));
vi.mock("@/components/content-state", () => import("./content-state"));
vi.mock("@/lib/sse-reconnect", () => import("../lib/sse-reconnect"));
vi.mock("@/lib/auth-context", () => {
  const auth = {
    getTripChat,
    getTrip: async () => null,
    getTripNotificationPreferences: async () => ({ chatMuted: false }),
    setTripNotificationPreferences,
    subscribeTripChat: async (_slug: string, onMessages: () => void) => {
      onNewMessages = onMessages;
    },
  };
  return { useAuth: () => auth };
});
vi.mock("@/lib/i18n-context", () => ({
  useI18n: () => ({ locale: "es", t }),
}));

const t = (key: TranslationKey, values?: Record<string, string | number>) =>
  translate("es", key, values);

const initialMessage: ChatMessage = {
  id: "1",
  content: "Hola",
  createdAt: "2027-01-01T10:00:00Z",
  isOwn: false,
  kind: "message",
  systemAction: null,
  author: { userId: "ana", name: "Ana", username: "ana", image: null },
};

describe("TripChat", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    root = createRoot({ textComponentTypes: ["Text"] });
    scrollToEnd.mockClear();
    readReduceMotion.mockReset().mockResolvedValue(false);
    removeReduceMotionListener.mockClear();
    getTripChat.mockReset().mockResolvedValue({ messages: [initialMessage] });
    setTripNotificationPreferences.mockReset();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
    expect(removeReduceMotionListener).toHaveBeenCalledOnce();
  });

  function contentSizeChanged() {
    const [list] = root.container.queryAll(
      (node) => node.type === "ScrollView",
    );
    const onContentSizeChange = list?.props.onContentSizeChange as () => void;
    onContentSizeChange();
  }

  async function receiveMessage(id: string) {
    getTripChat.mockResolvedValue({
      messages: [{ ...initialMessage, id, content: "Otra persona escribe" }],
    });
    await act(async () => onNewMessages());
    contentSizeChanged();
  }

  function textNodes(key: TranslationKey) {
    return root.container.queryAll(
      (node) => node.type === "Text" && node.children.includes(t(key)),
    );
  }

  function timeline() {
    return root.container.queryAll((node) => node.type === "ChatTimeline");
  }

  it("shows a retryable load error and displays messages after retrying", async () => {
    const retryLoad = Promise.withResolvers<TripChatPayload>();
    getTripChat
      .mockRejectedValueOnce(new Error("Network unavailable"))
      .mockReturnValueOnce(retryLoad.promise);
    await act(async () =>
      root.render(<TripChat slug="palma-paris" standalone />),
    );

    expect(textNodes("noMessages")).toHaveLength(0);
    expect(textNodes("loadError")[0]?.parent?.props.accessibilityRole).toBe(
      "alert",
    );
    const retryButton = textNodes("retry")[0]?.parent;
    expect(retryButton?.props.accessibilityRole).toBe("button");

    await act(async () => retryButton?.props.onPress());

    expect(getTripChat).toHaveBeenCalledTimes(2);
    expect(textNodes("loadError")).toHaveLength(0);
    expect(textNodes("noMessages")).toHaveLength(0);
    expect(
      root.container.queryAll((node) => node.type === "ActivityIndicator"),
    ).toHaveLength(1);

    await act(async () => retryLoad.resolve({ messages: [initialMessage] }));

    expect(timeline()[0]?.props.timeline).toContainEqual(
      expect.objectContaining({ message: initialMessage }),
    );
    expect(textNodes("retry")).toHaveLength(0);
  });

  it("shows the empty state when the chat has no messages", async () => {
    getTripChat.mockResolvedValueOnce({ messages: [] });
    await act(async () =>
      root.render(<TripChat slug="palma-paris" standalone />),
    );

    expect(textNodes("noMessages")).toHaveLength(1);
    expect(textNodes("loadError")).toHaveLength(0);
    expect(textNodes("retry")).toHaveLength(0);
  });

  it("keeps loaded messages when a realtime refresh fails", async () => {
    await act(async () =>
      root.render(<TripChat slug="palma-paris" standalone />),
    );
    getTripChat.mockRejectedValueOnce(new Error("Network unavailable"));

    await act(async () => onNewMessages());

    expect(getTripChat).toHaveBeenCalledTimes(2);
    expect(timeline()[0]?.props.timeline).toContainEqual(
      expect.objectContaining({ message: initialMessage }),
    );
    expect(textNodes("loadError")).toHaveLength(0);
    expect(textNodes("retry")).toHaveLength(0);
  });

  it("keeps a preference error below the composer after a realtime refresh", async () => {
    setTripNotificationPreferences.mockRejectedValueOnce(
      new Error("Network unavailable"),
    );
    await act(async () =>
      root.render(<TripChat slug="palma-paris" standalone />),
    );
    const [mute] = root.container.queryAll(
      (node) =>
        node.type === "Pressable" &&
        node.props.accessibilityLabel === t("muteChatNotifications"),
    );
    await act(async () => mute?.props.onPress());
    expect(setTripNotificationPreferences).toHaveBeenCalledOnce();

    await act(async () => onNewMessages());

    const [error] = textNodes("unexpectedError");
    const [input] = root.container.queryAll(
      (node) => node.type === "TextInput",
    );
    expect(error?.props.accessibilityRole).toBe("alert");
    expect(error?.parent?.children).toEqual([input?.parent, error]);
    expect(textNodes("loadError")).toHaveLength(0);
  });

  it.each([true, false])(
    "follows messages with reduced motion set to %s",
    async (enabled) => {
      readReduceMotion.mockResolvedValue(enabled);
      await act(async () => root.render(<TripChat slug="palma-paris" />));

      contentSizeChanged();
      expect(scrollToEnd).toHaveBeenNthCalledWith(1, { animated: false });

      await receiveMessage("2");
      expect(scrollToEnd).toHaveBeenNthCalledWith(2, { animated: !enabled });

      onReduceMotionChanged(!enabled);
      await receiveMessage("3");
      expect(scrollToEnd).toHaveBeenNthCalledWith(3, { animated: enabled });
    },
  );
});
