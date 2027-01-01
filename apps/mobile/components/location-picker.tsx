import { Feather } from "@expo/vector-icons";
import type { TravelLocation } from "@viajeroshub/shared";
import { useEffect, useMemo, useRef, useState, type Ref } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from "react-native";

import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n-context";

function locationIcon(kind: TravelLocation["kind"]) {
  return kind === "airport" ? "map-pin" : "globe";
}

type LocationPickerProps = {
  label: string;
  placeholder: string;
  includeAnywhere?: boolean;
  value: TravelLocation | null;
  onChange: (location: TravelLocation | null) => void;
  inputRef?: Ref<TextInputInstance>;
  invalid?: boolean;
};

export function LocationPicker({
  label,
  placeholder,
  includeAnywhere = false,
  value,
  onChange,
  inputRef,
  invalid = false,
}: LocationPickerProps) {
  const { locale, t } = useI18n();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const blurTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const requestId = useRef(0);
  const canSearch = editing && (Boolean(query.trim()) || includeAnywhere);
  const search = useMemo(
    () => (canSearch ? { query, locale, includeAnywhere, attempt } : null),
    [attempt, canSearch, includeAnywhere, locale, query],
  );
  const [response, setResponse] = useState<
    { search: NonNullable<typeof search> } & (
      { status: "success"; locations: TravelLocation[] } | { status: "error" }
    )
  >();
  const currentResponse = response?.search === search ? response : undefined;
  const loading = search !== null && !currentResponse;
  const error = currentResponse?.status === "error";
  const results =
    currentResponse?.status === "success" ? currentResponse.locations : [];

  useEffect(() => () => clearTimeout(blurTimeout.current), []);

  useEffect(() => {
    if (!search) return;
    const currentRequest = ++requestId.current;
    const timeout = setTimeout(async () => {
      try {
        const locations = await api.searchLocations(search.query, {
          includeAnywhere: search.includeAnywhere,
          locale: search.locale,
        });
        if (requestId.current === currentRequest)
          setResponse({ search, status: "success", locations });
      } catch {
        if (requestId.current === currentRequest)
          setResponse({ search, status: "error" });
      }
    }, 220);
    return () => {
      requestId.current = currentRequest + 1;
      clearTimeout(timeout);
    };
  }, [search]);

  if (value && !editing) {
    return (
      <View>
        <Text className="text-sm font-bold text-slate-800">{label}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("change")}. ${label}: ${value.name}`}
          onPress={() => {
            setQuery("");
            setEditing(true);
          }}
          className="mt-2 flex-row items-center rounded-xl border border-blue-200 bg-brand-50 p-4"
        >
          <Feather
            aria-hidden
            name={locationIcon(value.kind)}
            size={20}
            color="#0B6EFD"
            style={{ marginRight: 12 }}
          />
          <View className="min-w-0 flex-1">
            <Text className="font-bold text-slate-950">{value.name}</Text>
            <Text className="mt-0.5 text-xs text-slate-500" numberOfLines={1}>
              {value.subtitle}
            </Text>
          </View>
          <Text className="ml-2 font-bold text-brand-600">{t("change")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View>
      <Text className="text-sm font-bold text-slate-800">{label}</Text>
      <View
        className={`mt-2 flex-row items-center rounded-xl border bg-white px-4 ${invalid ? "border-red-600" : "border-slate-300"}`}
      >
        <Feather
          aria-hidden
          name="search"
          size={20}
          color="#0B6EFD"
          style={{ marginRight: 8 }}
        />
        <TextInput
          ref={inputRef}
          accessible
          accessibilityLabel={label}
          autoFocus={Boolean(value)}
          value={query}
          onFocus={({ currentTarget }) => {
            clearTimeout(blurTimeout.current);
            setEditing(true);
            if (value && typeof currentTarget !== "number") {
              AccessibilityInfo.sendAccessibilityEvent(currentTarget, "focus");
            }
          }}
          onBlur={() => {
            clearTimeout(blurTimeout.current);
            // Keep the suggestions available while a tap completes after blur.
            blurTimeout.current = setTimeout(() => setEditing(false), 180);
          }}
          onChangeText={setQuery}
          autoCapitalize="words"
          autoCorrect={false}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          className="h-14 flex-1 text-base text-slate-950"
        />
        {loading ? <ActivityIndicator color="#0B6EFD" /> : null}
      </View>

      {canSearch ? (
        <View className="mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {error ? (
            <View className="items-start px-4 py-2">
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                className="text-sm text-red-700"
              >
                {t("locationsError")}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAttempt((value) => value + 1)}
                className="min-h-11 justify-center rounded-lg px-2 active:bg-brand-50"
              >
                <Text className="text-sm font-bold text-brand-600">
                  {t("retry")}
                </Text>
              </Pressable>
            </View>
          ) : !loading && !results.length ? (
            <Text className="p-4 text-sm text-slate-500">
              {t("noLocations")}
            </Text>
          ) : (
            results.map((location) => (
              <Pressable
                key={location.id}
                accessibilityRole="button"
                accessibilityLabel={`${location.name}, ${location.subtitle}`}
                onPress={() => {
                  clearTimeout(blurTimeout.current);
                  setEditing(false);
                  setQuery("");
                  onChange(location);
                }}
                className="flex-row items-center border-b border-slate-100 p-3 active:bg-slate-50"
              >
                <Feather
                  aria-hidden
                  name={locationIcon(location.kind)}
                  size={20}
                  color="#0B6EFD"
                  style={{ marginRight: 12 }}
                />
                <View className="min-w-0 flex-1">
                  <Text className="font-bold text-slate-900" numberOfLines={1}>
                    {location.name}
                  </Text>
                  <Text
                    className="mt-0.5 text-xs text-slate-500"
                    numberOfLines={1}
                  >
                    {location.subtitle}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
