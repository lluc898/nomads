import {
  translate,
  type MobileProfile,
  type TranslationKey,
} from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileEditor } from "../components/profile-editor";

const mocks = vi.hoisted(() => ({
  enablePush: vi.fn(),
  openSettings: vi.fn(),
  permission: {
    status: "undetermined" as "granted" | "denied" | "undetermined",
    canAskAgain: true,
  },
  saveProfile: vi.fn(),
  signOut: vi.fn(),
  signOutEverywhere: vi.fn(),
}));
const locale = "es";
const t = (key: TranslationKey, values?: Record<string, string | number>) =>
  translate(locale, key, values);
const profile: MobileProfile = {
  id: "f9c975a6-cdef-4b10-8f9a-29c8f05c4b35",
  name: "Ana",
  email: "ana@example.test",
  image: null,
  username: "ana_viaja",
  instagramUrl: null,
  profileComplete: true,
};

vi.mock("@expo/vector-icons", () => ({ Feather: "Feather" }));
vi.mock("expo-file-system", () => ({ File: class FileMock {} }));
vi.mock("expo-image-picker", () => ({}));
vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: vi.fn() },
  Image: "Image",
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Linking: { openSettings: mocks.openSettings },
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
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    profile,
    saveProfile: mocks.saveProfile,
    signOut: mocks.signOut,
    signOutEverywhere: mocks.signOutEverywhere,
  }),
}));
vi.mock("@/lib/config", () => ({ absoluteMediaUrl: () => null }));
vi.mock("@/lib/api", () => ({ api: { checkUsernameAvailability: vi.fn() } }));
vi.mock("@/lib/i18n-context", () => ({ useI18n: () => ({ t, locale }) }));
vi.mock("@/lib/tab-bar-inset", () => ({ useTabBarInset: () => 0 }));
vi.mock("@/lib/notifications-context", () => ({
  useNotifications: () => ({
    pushPermission: mocks.permission,
    enablePush: mocks.enablePush,
  }),
}));
vi.mock("@/lib/push-permission", () => ({
  getPushPermissionAction: (
    status: "granted" | "denied" | "undetermined",
    canAskAgain: boolean,
  ) =>
    status === "granted" ? "none" : canAskAgain ? "request" : "openSettings",
}));
vi.mock("@/components/language-selector", () => ({
  LanguageSelector: "LanguageSelector",
}));

describe("ProfileEditor push permission row", () => {
  let root: ReturnType<typeof createRoot>;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.permission.status = "undetermined";
    mocks.permission.canAskAgain = true;
    mocks.enablePush.mockReset().mockResolvedValue(undefined);
    mocks.openSettings.mockReset().mockResolvedValue(undefined);
    root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<ProfileEditor />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  function texts() {
    return root.container.queryAll((node) => node.type === "Text");
  }

  function button(label: string) {
    return texts().find(
      (node) =>
        node.parent?.props.accessibilityRole === "button" &&
        node.children.includes(label),
    )?.parent;
  }

  it("offers the request action while the system can still ask", async () => {
    expect(
      texts().some((node) =>
        node.children.includes(t("pushNotificationsDisabled")),
      ),
    ).toBe(true);
    const activate = button(t("enablePushNotifications"));
    expect(activate?.props.accessibilityRole).toBe("button");
    await act(async () => activate?.props.onPress());
    expect(mocks.enablePush).toHaveBeenCalledOnce();
  });

  it("opens system settings after permission is denied permanently", async () => {
    mocks.permission.status = "denied";
    mocks.permission.canAskAgain = false;
    await act(async () => root.render(<ProfileEditor />));

    const settings = button(t("openNotificationSettings"));
    expect(settings?.props.accessibilityRole).toBe("button");
    await act(async () => settings?.props.onPress());
    expect(mocks.openSettings).toHaveBeenCalledOnce();
  });

  it("shows the enabled state and no action after permission is granted", async () => {
    mocks.permission.status = "granted";
    await act(async () => root.render(<ProfileEditor />));

    expect(
      texts().some((node) =>
        node.children.includes(t("pushNotificationsEnabled")),
      ),
    ).toBe(true);
    expect(button(t("enablePushNotifications"))).toBeUndefined();
    expect(button(t("openNotificationSettings"))).toBeUndefined();
  });
});
