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
  checkUsernameAvailability: vi.fn(),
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
let profile: MobileProfile = {
  id: "f9c975a6-cdef-4b10-8f9a-29c8f05c4b35",
  name: "Ana",
  email: "ana@example.test",
  image: "https://example.test/avatar.jpg",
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
vi.mock("@/lib/config", () => ({
  absoluteMediaUrl: (image: string | null) => image,
}));
vi.mock("@/lib/api", () => ({
  api: { checkUsernameAvailability: mocks.checkUsernameAvailability },
}));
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
    profile = {
      id: "f9c975a6-cdef-4b10-8f9a-29c8f05c4b35",
      name: "Ana",
      email: "ana@example.test",
      image: null,
      username: "ana_viaja",
      instagramUrl: null,
      profileComplete: true,
    };
    mocks.enablePush.mockReset().mockResolvedValue(undefined);
    mocks.checkUsernameAvailability.mockReset();
    mocks.saveProfile.mockReset().mockResolvedValue(undefined);
    mocks.openSettings.mockReset().mockResolvedValue(undefined);
    root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<ProfileEditor />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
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

  it("shows a retryable availability error and still submits the profile", async () => {
    vi.useFakeTimers();
    profile = {
      ...profile,
      username: null,
      image: "https://example.test/avatar.jpg",
    };
    mocks.checkUsernameAvailability.mockRejectedValue(new Error("Offline"));
    await act(async () => root.render(<ProfileEditor />));

    const usernameInput = root.container.queryAll(
      (node) => node.type === "TextInput",
    )[0];
    await act(async () => usernameInput?.props.onChangeText("viajera_nueva"));
    await act(async () => vi.advanceTimersByTimeAsync(450));

    expect(
      texts().some((node) =>
        node.children.includes(t("usernameAvailabilityError")),
      ),
    ).toBe(true);
    expect(
      texts().some((node) => node.children.includes(t("usernameRequirements"))),
    ).toBe(false);

    const saveButton = button(t("saveChanges"));
    await act(async () => saveButton?.props.onPress());
    expect(mocks.saveProfile).toHaveBeenCalledOnce();
  });

  it("retries the availability check and updates to available", async () => {
    vi.useFakeTimers();
    profile = { ...profile, username: null };
    mocks.checkUsernameAvailability
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(true);
    await act(async () => root.render(<ProfileEditor />));

    const usernameInput = root.container.queryAll(
      (node) => node.type === "TextInput",
    )[0];
    await act(async () => usernameInput?.props.onChangeText("viajera_nueva"));
    await act(async () => vi.advanceTimersByTimeAsync(450));
    const retry = button(t("retry"));
    await act(async () => retry?.props.onPress());
    await act(async () => vi.advanceTimersByTimeAsync(450));

    expect(mocks.checkUsernameAvailability).toHaveBeenCalledTimes(2);
    expect(
      texts().some((node) => node.children.includes(t("usernameAvailable"))),
    ).toBe(true);
  });
});
