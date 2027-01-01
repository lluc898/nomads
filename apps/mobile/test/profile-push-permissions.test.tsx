import {
  translate,
  type MobileProfile,
  type SupportedLocale,
  type TranslationKey,
} from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileEditor } from "../components/profile-editor";

const mocks = vi.hoisted(() => ({
  enablePush: vi.fn(),
  alert: vi.fn(),
  openSettings: vi.fn(),
  photoPermission: { granted: false, canAskAgain: false },
  requestPhotoPermission: vi.fn(),
  permission: {
    status: "undetermined" as "granted" | "denied" | "undetermined",
    canAskAgain: true,
  },
  saveProfile: vi.fn(),
  signOut: vi.fn(),
  signOutEverywhere: vi.fn(),
}));
let locale: SupportedLocale = "es";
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
vi.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: mocks.requestPhotoPermission,
  launchImageLibraryAsync: vi.fn(),
}));
vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: mocks.alert },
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
    mocks.photoPermission.granted = false;
    mocks.photoPermission.canAskAgain = false;
    mocks.requestPhotoPermission.mockReset().mockImplementation(async () => ({
      ...mocks.photoPermission,
    }));
    mocks.alert.mockReset();
    locale = "es";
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

  function labeledPressable(label: string) {
    return root.container
      .queryAll((node) => node.type === "Pressable")
      .find((node) => node.props.accessibilityLabel === label);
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

  it("shows the translated photo permission alert and opens settings when it cannot ask again", async () => {
    locale = "en";
    mocks.photoPermission.canAskAgain = false;
    await act(async () => root.render(<ProfileEditor />));
    const changePhoto = labeledPressable(t("changePhoto"));
    await act(async () => changePhoto?.props.onPress());

    expect(mocks.alert).toHaveBeenCalledOnce();
    const [title, message, buttons] = mocks.alert.mock.calls[0] ?? [];
    expect(title).toBe(t("photoPermissionTitle"));
    expect(message).toBe(t("photoPermissionMessage"));
    expect(buttons?.map((item: { text: string }) => item.text)).toEqual([
      t("cancel"),
      t("openNotificationSettings"),
    ]);
    await act(async () => buttons?.[1]?.onPress?.());
    expect(mocks.openSettings).toHaveBeenCalledOnce();
  });

  it("does not offer settings while the photo permission can still be requested", async () => {
    mocks.photoPermission.canAskAgain = true;
    const changePhoto = labeledPressable(t("changePhoto"));
    await act(async () => changePhoto?.props.onPress());

    const buttons = mocks.alert.mock.calls[0]?.[2] ?? [];
    expect(buttons.map((item: { text: string }) => item.text)).toEqual([
      t("cancel"),
      t("close"),
    ]);
    expect(
      buttons.some(
        (item: { text: string }) => item.text === t("openNotificationSettings"),
      ),
    ).toBe(false);
    expect(mocks.openSettings).not.toHaveBeenCalled();
  });
});
