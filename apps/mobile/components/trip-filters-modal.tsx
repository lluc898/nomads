import type { TripFilterName } from "@viajeroshub/shared";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { useI18n } from "@/lib/i18n-context";
import { parseTripFilterDraft, type TripFilterDraft } from "@/lib/trip-filters";
import { useReducedMotion } from "@/lib/use-reduced-motion";

type Parsed = Extract<
  ReturnType<typeof parseTripFilterDraft>,
  { success: true }
>;

/**
 * Panel de filtros. Se monta al abrirlo, así cada vez parte de los filtros
 * aplicados y lo no aplicado se descarta.
 */
export function TripFiltersModal({
  applied,
  onApply,
  onClose,
}: {
  applied: TripFilterDraft;
  onApply: (result: Parsed) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [draft, setDraft] = useState(applied);
  const [error, setError] = useState<"number" | "range" | null>(null);

  function set(name: TripFilterName, value: string) {
    setError(null);
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function apply() {
    const result = parseTripFilterDraft(draft);
    if (result.success) onApply(result);
    else setError(result.error);
  }

  function numberInput(
    name: TripFilterName,
    label: string,
    placeholder: string,
    decimal = false,
  ) {
    return (
      <TextInput
        accessibilityLabel={label}
        value={draft[name] ?? ""}
        onChangeText={(value) => set(name, value)}
        keyboardType={decimal ? "decimal-pad" : "number-pad"}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        className="h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-950"
      />
    );
  }

  function range(
    label: string,
    min: TripFilterName,
    max: TripFilterName,
    decimal = false,
  ) {
    return (
      <View className="mb-5">
        <Text className="mb-2 text-sm font-bold text-slate-900">{label}</Text>
        <View className="flex-row gap-3">
          {numberInput(
            min,
            `${label}: ${t("filterMin")}`,
            t("filterMin"),
            decimal,
          )}
          {numberInput(
            max,
            `${label}: ${t("filterMax")}`,
            t("filterMax"),
            decimal,
          )}
        </View>
      </View>
    );
  }

  function toggle(name: TripFilterName, label: string) {
    return (
      <View className="min-h-12 flex-row items-center justify-between gap-3">
        <Text className="flex-1 font-semibold text-slate-700">{label}</Text>
        <Switch
          accessibilityLabel={label}
          value={draft[name] === "true"}
          onValueChange={(value) => set(name, value ? "true" : "")}
          trackColor={{ true: "#0B6EFD" }}
        />
      </View>
    );
  }

  return (
    <Modal
      visible
      animationType={reduceMotion ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        <SafeAreaView className="flex-1 bg-slate-50">
          <KeyboardAvoidingView
            className="flex-1"
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
              <Text className="text-2xl font-extrabold text-slate-950">
                {t("filters")}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                className="min-h-11 justify-center rounded-xl px-3 active:bg-slate-100"
              >
                <Text className="font-bold text-brand-600">{t("close")}</Text>
              </Pressable>
            </View>

            <ScrollView
              contentContainerClassName="px-5 py-5"
              keyboardShouldPersistTaps="handled"
            >
              {range(t("filterPrice"), "minBudget", "maxBudget", true)}
              <Text className="-mt-3 mb-5 text-xs text-slate-500">
                {t("filterPriceHelp")}
              </Text>
              {range(t("filterMembers"), "minParticipants", "maxParticipants")}
              {range(t("filterCapacity"), "minCapacity", "maxCapacity")}
              <View className="mb-5">
                {toggle("unlimitedCapacity", t("filterUnlimitedOnly"))}
              </View>
              <Text className="mb-2 text-sm font-bold text-slate-900">
                {t("filterSpots")}
              </Text>
              <View className="mb-5 flex-row">
                {numberInput("minAvailableSpots", t("filterSpots"), "")}
              </View>
              {toggle("includeExpired", t("filterIncludeExpired"))}
            </ScrollView>

            <View className="border-t border-slate-200 bg-white px-5 pb-3 pt-3">
              {error ? (
                <Text
                  accessibilityRole="alert"
                  className="mb-3 text-sm font-semibold text-red-700"
                >
                  {t(
                    error === "range" ? "filterInvalid" : "filterInvalidNumber",
                  )}
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={apply}
                className="min-h-12 items-center justify-center rounded-xl bg-brand-500 px-5"
              >
                <Text className="font-bold text-white">{t("filterApply")}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  onApply({ success: true, draft: {}, filters: {} })
                }
                className="mt-1 min-h-12 items-center justify-center rounded-xl px-5 active:bg-brand-50"
              >
                <Text className="font-bold text-brand-600">
                  {t("filterClear")}
                </Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
