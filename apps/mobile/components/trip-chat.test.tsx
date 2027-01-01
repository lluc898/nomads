import {
  translate,
  type ChatMessage,
  type TranslationKey,
} from "@viajeroshub/shared";
import { act, createElement, useImperativeHandle, type Ref } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TripChat } from "./trip-chat";

const scrollToEnd = vi.fn<(options: { animated: boolean }) => void>();
const { getTripChat } = vi.hoisted(() => ({ getTripChat: vi.fn() }));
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
vi.mock("@/lib/sse-reconnect", () => import("../lib/sse-reconnect"));
vi.mock("@/lib/auth-context", () => {
  const auth = {
    getTripChat,
    getTrip: async () => null,
    getTripNotificationPreferences: async () => ({ chatMuted: false }),
    subscribeTripChat: async (_slug: string, onMessages: () => void) => {
      onNewMessages = onMessages;
    },
  };
  return { useAuth: () => auth };
});
vi.mock("@/lib/i18n-context", () => {
  const t = (key: TranslationKey, values?: Record<string, string | number>) =>
    translate("es", key, values);
  return { useI18n: () => ({ locale: "es", t }) };
});

const initialMessage: ChatMessage = {
  id: "1",
  content: "Hola",
  createdAt: "2027-01-01T10:00:00Z",
  isOwn: false,
  kind: "message",
  systemAction: null,
  author: { userId: "ana", name: "Ana", username: "ana", image: null },
};

describe("TripChat auto-scroll", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    root = createRoot();
    scrollToEnd.mockClear();
    removeReduceMotionListener.mockClear();
    getTripChat.mockReset().mockResolvedValue({ messages: [initialMessage] });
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
