import { translate, type TranslationKey } from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NotificationBell } from "./notification-bell";

let unreadCount: number;

vi.mock("expo-router", () => ({ useRouter: () => ({}) }));
vi.mock("@expo/vector-icons", () => ({ Feather: "Feather" }));
vi.mock("react-native", () => ({
  Pressable: "Pressable",
  Text: "Text",
  View: "View",
}));
vi.mock("@/lib/i18n-context", () => ({
  useI18n: () => ({
    locale: "es",
    t: (key: TranslationKey) => translate("es", key),
  }),
}));
vi.mock("@/lib/notifications-context", () => ({
  useNotifications: () => ({ unreadCount }),
}));

describe("NotificationBell", () => {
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
    [0, "Notificaciones"],
    [1, "Notificaciones, 1 sin leer"],
    [3, "Notificaciones, 3 sin leer"],
    [120, "Notificaciones, 120 sin leer"],
  ] as const)(
    "labels the button with %i unread notifications",
    async (count, label) => {
      unreadCount = count;
      await act(async () => root.render(<NotificationBell />));

      const [button] = root.container.queryAll(
        (node) => node.props.accessibilityRole === "button",
      );
      expect(button?.props.accessibilityLabel).toBe(label);
    },
  );
});
