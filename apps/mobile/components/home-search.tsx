import { Feather } from "@expo/vector-icons";
import type { TravelLocation, TripDateSelection } from "@viajeroshub/shared";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  type TextInputInstance,
  View,
} from "react-native";

import { LocationPicker } from "@/components/location-picker";
import {
  TravelDatePicker,
  type TravelDatePickerHandle,
} from "@/components/travel-date-picker";
import { useI18n } from "@/lib/i18n-context";
import {
  missingTripSearchFields,
  serializeTripSearch,
  type TripSearchField,
  type TripSearchSelection,
} from "@/lib/trip-search";

type HomeSearchProps = {
  initialValue?: TripSearchSelection | null;
  loading?: boolean;
  onSubmit?: (search: TripSearchSelection) => void;
};

const missingMessageKey = {
  origin: "searchMissingOrigin",
  destination: "searchMissingDestination",
  dates: "searchMissingDates",
} as const satisfies Record<TripSearchField, string>;

export function HomeSearch({
  initialValue = null,
  loading = false,
  onSubmit,
}: HomeSearchProps) {
  const router = useRouter();
  const { t } = useI18n();
  const originRef = useRef<TextInputInstance>(null);
  const destinationRef = useRef<TextInputInstance>(null);
  const datesRef = useRef<TravelDatePickerHandle>(null);
  const [origin, setOrigin] = useState<TravelLocation | null>(
    initialValue?.origin ?? null,
  );
  const [destination, setDestination] = useState<TravelLocation | null>(
    initialValue?.destination ?? null,
  );
  const [dates, setDates] = useState<TripDateSelection | null>(
    initialValue?.dates ?? null,
  );
  const [attempted, setAttempted] = useState(false);
  const missing = missingTripSearchFields({ origin, destination, dates });
  const showMissing = attempted && missing.length > 0;

  function focusField(field: TripSearchField) {
    if (field === "origin") originRef.current?.focus();
    else if (field === "destination") destinationRef.current?.focus();
    else datesRef.current?.open();
  }

  function search() {
    if (loading) return;
    if (!origin || !destination || !dates) {
      setAttempted(true);
      if (missing[0]) focusField(missing[0]);
      return;
    }
    const selection = { origin, destination, dates };
    if (onSubmit) {
      onSubmit(selection);
      return;
    }
    router.push({
      pathname: "/search-results",
      params: serializeTripSearch(selection),
    });
  }

  return (
    <View className="gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <LocationPicker
        label={t("from")}
        placeholder={t("locationPlaceholder")}
        value={origin}
        onChange={setOrigin}
        inputRef={originRef}
        invalid={showMissing && missing.includes("origin")}
      />
      <LocationPicker
        label={t("to")}
        placeholder={t("destinationPlaceholder")}
        includeAnywhere
        value={destination}
        onChange={setDestination}
        inputRef={destinationRef}
        invalid={showMissing && missing.includes("destination")}
      />
      <TravelDatePicker
        ref={datesRef}
        initialValue={dates}
        onChange={setDates}
        invalid={showMissing && missing.includes("dates")}
      />
      <View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("searchTrips")}
          accessibilityState={{ disabled: loading, busy: loading }}
          disabled={loading}
          onPress={search}
          className="h-14 flex-row items-center justify-center rounded-xl bg-brand-500 active:bg-brand-600"
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <Feather
                aria-hidden
                name="search"
                size={20}
                color="white"
                style={{ marginRight: 8 }}
              />
              <Text className="text-base font-bold text-white">
                {t("searchTrips")}
              </Text>
            </>
          )}
        </Pressable>
        {showMissing ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            className="mt-3 text-sm font-semibold leading-5 text-red-700"
          >
            {missing.map((field) => t(missingMessageKey[field])).join(" ")}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
