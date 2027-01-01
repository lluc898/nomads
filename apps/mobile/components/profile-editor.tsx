import { Feather } from "@expo/vector-icons";
import {
  instagramHandleFromUrl,
  apiErrorCodeFrom,
  apiErrorText,
  PROFILE_PHOTO_MAX_BYTES,
  profileFieldErrorText,
  profileFieldErrorsSchema,
  validationErrorText,
  usernameSchema,
} from "@viajeroshub/shared";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/lib/auth-context";
import { absoluteMediaUrl } from "@/lib/config";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n-context";
import { useTabBarInset } from "@/lib/tab-bar-inset";
import { getPushPermissionAction } from "@/lib/push-permission";
import { useNotifications } from "@/lib/notifications-context";
import { getPhotoPermissionAlert } from "../lib/photo-permission-alert";
import { LanguageSelector } from "@/components/language-selector";

export type Availability =
  "idle" | "checking" | "available" | "taken" | "invalid" | "error";

export function ProfileEditor({ mandatory = false }: { mandatory?: boolean }) {
  const tabBarInset = useTabBarInset();
  const { t } = useI18n();
  const { profile, saveProfile, signOut, signOutEverywhere } = useAuth();
  const { pushPermission, enablePush } = useNotifications();
  const [username, setUsername] = useState(profile?.username ?? "");
  const [instagram, setInstagram] = useState(
    instagramHandleFromUrl(profile?.instagramUrl ?? null),
  );
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [availability, setAvailability] = useState<Availability>("idle");
  const [availabilityRetry, setAvailabilityRetry] = useState(0);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [everywhereError, setEverywhereError] = useState(false);
  const [pushPending, setPushPending] = useState(false);
  const [pushError, setPushError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const usernameIsFixed = Boolean(profile?.username);
  const avatarUrl = photo?.uri ?? absoluteMediaUrl(profile?.image ?? null);
  const pushAction = getPushPermissionAction(
    pushPermission.status,
    pushPermission.canAskAgain,
  );

  useEffect(() => {
    if (usernameIsFixed) return;
    const parsed = usernameSchema.safeParse(username);
    if (!parsed.success) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      void api
        .checkUsernameAvailability(parsed.data, controller.signal)
        .then((available) => setAvailability(available ? "available" : "taken"))
        .catch((error: unknown) => {
          if (!(error instanceof Error && error.name === "AbortError")) {
            setAvailability("error");
          }
        });
    }, 450);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [availabilityRetry, username, usernameIsFixed]);

  const initials = useMemo(() => {
    const source = profile?.name || username || "V";
    return source
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  }, [profile?.name, username]);

  function confirmSignOutEverywhere() {
    Alert.alert(t("signOutEverywhere"), t("signOutEverywhereConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("signOutEverywhere"),
        style: "destructive",
        onPress: () => {
          setEverywhereError(false);
          // Si va bien, la sesión se cierra y esta pantalla desaparece.
          signOutEverywhere().catch(() => setEverywhereError(true));
        },
      },
    ]);
  }

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      const notice = getPhotoPermissionAlert(t, permission.canAskAgain);
      Alert.alert(notice.title, notice.message, [
        { text: t("cancel"), style: "cancel" },
        {
          text:
            notice.action === "openSettings"
              ? t("openNotificationSettings")
              : t("close"),
          ...(notice.action === "openSettings"
            ? { onPress: () => void Linking.openSettings() }
            : {}),
        },
      ]);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) {
      if (asset.fileSize && asset.fileSize > PROFILE_PHOTO_MAX_BYTES) {
        setFieldErrors({ photo: [t("photoSizeError")] });
        return;
      }
      setPhoto(asset);
      setFieldErrors((errors) => ({ ...errors, photo: [] }));
    }
  }

  async function submit() {
    setMessage(null);
    setFieldErrors({});
    const parsedUsername = usernameSchema.safeParse(username);
    if (!parsedUsername.success) {
      setFieldErrors({
        username: parsedUsername.error.issues.map((issue) =>
          validationErrorText(t, issue.message, t("profileSaveError")),
        ),
      });
      return;
    }
    if (!usernameIsFixed && shouldBlockUsernameSave(availability)) {
      setFieldErrors({ username: [t("usernameChooseAvailable")] });
      return;
    }
    if (!avatarUrl) {
      setFieldErrors({ photo: [t("photoRequired")] });
      return;
    }

    const formData = new FormData();
    formData.append("username", parsedUsername.data);
    formData.append("instagram", instagram);
    if (photo) {
      const selectedFile = new File(photo.uri);
      formData.append(
        "photo",
        selectedFile,
        photo.fileName ?? selectedFile.name,
      );
    }

    setPending(true);
    try {
      await saveProfile(formData);
      setPhoto(null);
      setMessage(t("profileSaved"));
    } catch (error) {
      const apiErrors = getApiErrors(error);
      const fieldCodes = getApiFieldCodes(error);
      const localizedFieldErrors = Object.fromEntries(
        Object.entries(fieldCodes).flatMap(([field, codes]) =>
          codes?.length
            ? [[field, codes.map((code) => profileFieldErrorText(t, code))]]
            : [],
        ),
      );
      const localizedApiErrors = Object.fromEntries(
        Object.entries(apiErrors).map(([field, messages]) => [
          field,
          messages.map((message) =>
            validationErrorText(t, message, t("profileSaveError")),
          ),
        ]),
      );
      setFieldErrors({ ...localizedApiErrors, ...localizedFieldErrors });
      setMessage(
        apiErrorText(t, apiErrorCodeFrom(error), t("profileSaveError")),
      );
    } finally {
      setPending(false);
    }
  }

  async function activatePushNotifications() {
    setPushError(false);
    setPushPending(true);
    try {
      await enablePush();
    } catch {
      setPushError(true);
    } finally {
      setPushPending(false);
    }
  }

  function openNotificationSettings() {
    setPushError(false);
    void Linking.openSettings().catch(() => setPushError(true));
  }

  if (!profile) return null;

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="px-5 pb-12"
          contentContainerStyle={
            tabBarInset ? { paddingBottom: tabBarInset } : undefined
          }
          keyboardShouldPersistTaps="handled"
        >
          <View className="pb-5 pt-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold uppercase tracking-widest text-brand-600">
                {mandatory ? t("firstStep") : t("yourAccount")}
              </Text>
              <LanguageSelector />
            </View>
            <Text className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">
              {mandatory ? t("completeProfile") : t("editProfile")}
            </Text>
            <Text className="mt-2 leading-6 text-slate-600">
              {t("profileIntro")}
            </Text>
          </View>

          <View className="items-center rounded-3xl border border-slate-200 bg-white p-6">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("changePhoto")}
              onPress={pickPhoto}
              className="relative h-32 w-32"
            >
              {avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  className="h-32 w-32 rounded-full bg-slate-100"
                />
              ) : (
                <View className="h-32 w-32 items-center justify-center rounded-full bg-brand-50">
                  <Text className="text-3xl font-extrabold text-brand-600">
                    {initials}
                  </Text>
                </View>
              )}
              <View className="absolute bottom-0 right-0 h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-brand-500">
                <Feather aria-hidden name="edit-2" size={18} color="white" />
              </View>
            </Pressable>
            <Text className="mt-3 text-sm font-semibold text-brand-600">
              {t("tapPhoto")}
            </Text>
            <FieldError messages={fieldErrors.photo} />
          </View>

          <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-5">
            <Text className="text-sm font-bold text-slate-800">
              {t("username")}
            </Text>
            {usernameIsFixed ? (
              <View
                accessible
                accessibilityLabel={t("usernameFixedLabel", {
                  username: `@${username}`,
                })}
                className="mt-2 min-h-14 flex-row items-center gap-3 rounded-xl bg-slate-50 px-4"
              >
                <Text className="flex-1 text-base font-semibold leading-6 text-slate-900">
                  @{username}
                </Text>
                <Feather name="lock" size={16} color="#64748B" />
              </View>
            ) : (
              <View className="mt-2 min-h-14 flex-row items-center rounded-xl border border-slate-300 bg-white px-4">
                <Text className="text-base leading-6 text-slate-500">@</Text>
                <TextInput
                  value={username}
                  accessibilityLabel={t("username")}
                  onChangeText={(value) => {
                    const normalized = value.replace(/^@/, "").toLowerCase();
                    setUsername(normalized);
                    setAvailability(
                      usernameSchema.safeParse(normalized).success
                        ? "checking"
                        : normalized
                          ? "invalid"
                          : "idle",
                    );
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={t("usernamePlaceholder")}
                  placeholderTextColor="#94A3B8"
                  className="h-14 flex-1 text-base leading-6 text-slate-950"
                />
              </View>
            )}
            {usernameIsFixed ? (
              <Text className="mt-2 text-xs leading-5 text-slate-500">
                {t("usernameFixed")}
              </Text>
            ) : (
              <AvailabilityMessage
                value={availability}
                t={t}
                onRetry={() => {
                  setAvailability("checking");
                  setAvailabilityRetry((retry) => retry + 1);
                }}
              />
            )}
            <FieldError messages={fieldErrors.username} />

            <Text className="mt-5 text-sm font-bold text-slate-800">
              {t("instagramOptional")}
            </Text>
            <TextInput
              value={instagram}
              onChangeText={setInstagram}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={255}
              accessibilityLabel={t("instagramOptional")}
              accessibilityHint={t("instagramHint")}
              className="mt-2 h-14 rounded-xl border border-slate-300 px-4 text-base text-slate-950"
            />
            <Text aria-hidden className="mt-2 text-xs leading-5 text-slate-500">
              {t("instagramHint")}
            </Text>
            <FieldError messages={fieldErrors.instagram} />
          </View>

          {message ? (
            <Text
              accessibilityRole="alert"
              className={`mt-4 rounded-xl p-3 text-sm ${Object.keys(fieldErrors).length ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}
            >
              {message}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={submit}
            disabled={pending || (!usernameIsFixed && availability === "taken")}
            className="mt-5 h-14 items-center justify-center rounded-xl bg-brand-500 active:bg-brand-600 disabled:opacity-50"
          >
            {pending ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="text-base font-bold text-white">
                {mandatory ? t("saveContinue") : t("saveChanges")}
              </Text>
            )}
          </Pressable>

          {!mandatory ? (
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-5">
              <View className="flex-row items-start justify-between gap-4">
                <View className="flex-1">
                  <Text className="text-base font-bold text-slate-900">
                    {t("pushNotifications")}
                  </Text>
                  <Text
                    accessibilityLiveRegion="polite"
                    className="mt-1 text-sm font-semibold text-slate-700"
                  >
                    {t(
                      pushPermission.status === "granted"
                        ? "pushNotificationsEnabled"
                        : "pushNotificationsDisabled",
                    )}
                  </Text>
                  <Text className="mt-2 text-sm leading-5 text-slate-600">
                    {t("pushNotificationsHelp")}
                  </Text>
                </View>
                {pushAction !== "none" ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t(
                      pushAction === "request"
                        ? "enablePushNotifications"
                        : "openNotificationSettings",
                    )}
                    accessibilityState={{
                      disabled: pushPending,
                      busy: pushPending,
                    }}
                    disabled={pushPending}
                    onPress={
                      pushAction === "request"
                        ? activatePushNotifications
                        : openNotificationSettings
                    }
                    className="min-h-11 items-center justify-center rounded-xl bg-brand-500 px-4 disabled:opacity-50"
                  >
                    {pushPending ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text className="font-bold text-white">
                        {t(
                          pushAction === "request"
                            ? "enablePushNotifications"
                            : "openNotificationSettings",
                        )}
                      </Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
              {pushError ? (
                <Text
                  accessibilityRole="alert"
                  className="mt-3 text-sm font-semibold text-red-700"
                >
                  {t("pushNotificationsError")}
                </Text>
              ) : null}
            </View>
          ) : null}

          {!mandatory ? (
            <Pressable
              accessibilityRole="button"
              onPress={signOut}
              className="mt-3 h-12 items-center justify-center rounded-xl"
            >
              <Text className="font-bold text-red-600">{t("navSignOut")}</Text>
            </Pressable>
          ) : null}
          {!mandatory ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={confirmSignOutEverywhere}
                className="h-12 items-center justify-center rounded-xl"
              >
                <Text className="font-bold text-red-600">
                  {t("signOutEverywhere")}
                </Text>
              </Pressable>
              <Text className="px-2 text-center text-xs leading-5 text-slate-500">
                {t("signOutEverywhereHelp")}
              </Text>
              {everywhereError ? (
                <Text
                  accessibilityRole="alert"
                  className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {t("unexpectedError")}
                </Text>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AvailabilityMessage({
  value,
  t,
  onRetry,
}: {
  value: Availability;
  t: ReturnType<typeof useI18n>["t"];
  onRetry: () => void;
}) {
  if (value === "idle")
    return (
      <Text className="mt-2 text-xs text-slate-500">
        {t("usernameRequirements")}
      </Text>
    );
  if (value === "checking")
    return (
      <Text className="mt-2 text-xs text-slate-500">
        {t("checkingAvailability")}
      </Text>
    );
  if (value === "available")
    return (
      <Text className="mt-2 text-xs font-semibold text-green-700">
        {t("usernameAvailable")}
      </Text>
    );
  if (value === "taken")
    return (
      <Text className="mt-2 text-xs font-semibold text-red-700">
        {t("usernameTaken")}
      </Text>
    );
  if (value === "error")
    return (
      <View className="mt-2 flex-row flex-wrap items-center gap-x-3 gap-y-1">
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="text-xs font-semibold text-red-700"
        >
          {t("usernameAvailabilityError")}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("retry")}
          onPress={onRetry}
          className="min-h-8 justify-center"
        >
          <Text className="text-brand-700 text-xs font-bold">{t("retry")}</Text>
        </Pressable>
      </View>
    );
  return (
    <Text className="mt-2 text-xs text-red-700">
      {t("usernameRequirements")}
    </Text>
  );
}

export function shouldBlockUsernameSave(value: Availability) {
  return value !== "available" && value !== "error";
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <Text className="mt-2 text-xs text-red-700">{messages[0]}</Text>;
}

function getApiErrors(error: unknown): Record<string, string[]> {
  if (typeof error !== "object" || error === null || !("errors" in error))
    return {};
  const errors = error.errors;
  if (typeof errors !== "object" || errors === null) return {};
  return errors as Record<string, string[]>;
}

function getApiFieldCodes(error: unknown) {
  if (typeof error !== "object" || error === null || !("fieldCodes" in error))
    return {};
  const parsed = profileFieldErrorsSchema.safeParse(error.fieldCodes);
  return parsed.success ? parsed.data : {};
}
