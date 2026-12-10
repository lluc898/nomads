import { Feather } from "@expo/vector-icons";
import { apiErrorCodeFrom, apiErrorText } from "@viajeroshub/shared";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { LanguageSelector } from "@/components/language-selector";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";

export default function AccessScreen() {
  const { signIn } = useAuth();
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn() {
    setPending(true);
    setError(null);
    try {
      await signIn();
    } catch (caughtError) {
      setError(
        apiErrorText(t, apiErrorCodeFrom(caughtError), t("accessErrorGeneric")),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 justify-between bg-slate-50 px-6 pb-8 pt-10">
      <View>
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-extrabold tracking-tight text-slate-950">
            Viajeros<Text className="text-brand-500">Hub</Text>
          </Text>
          <LanguageSelector />
        </View>
        <View className="mt-14 h-16 w-16 items-center justify-center rounded-2xl bg-brand-500">
          <Feather aria-hidden name="compass" size={30} color="white" />
        </View>
        <Text className="mt-7 text-4xl font-extrabold leading-[44px] tracking-tight text-slate-950">
          {t("accessTitle")}
        </Text>
        <Text className="mt-4 text-base leading-6 text-slate-600">
          {t("accessSubtitle")}
        </Text>
      </View>

      <View>
        {error ? (
          <Text
            accessibilityRole="alert"
            className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={pending}
          onPress={handleSignIn}
          className="h-14 flex-row items-center justify-center rounded-xl border border-slate-300 bg-white active:bg-slate-100 disabled:opacity-60"
        >
          {pending ? (
            <ActivityIndicator color="#0B6EFD" />
          ) : (
            <Text className="text-base font-bold text-slate-900">
              {t("continueGoogle")}
            </Text>
          )}
        </Pressable>
        <Text className="mt-4 text-center text-xs leading-5 text-slate-500">
          {t("terms")}
        </Text>
      </View>
    </SafeAreaView>
  );
}
