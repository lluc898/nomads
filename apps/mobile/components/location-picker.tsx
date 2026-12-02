import { Feather } from "@expo/vector-icons";
import type { TravelLocation } from "@viajeroshub/shared";
import { useEffect, useRef, useState, type Ref } from "react";
import {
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
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<TravelLocation[]>([]);
  const requestId = useRef(0);

  useEffect(() => {
    if (!focused || value || (!query.trim() && !includeAnywhere)) return;
    const currentRequest = ++requestId.current;
    const timeout = setTimeout(() => {
      api
        .searchLocations(query, { includeAnywhere, locale })
        .then((locations) => {
          if (requestId.current === currentRequest) setResults(locations);
        })
        .catch(() => {
          if (requestId.current === currentRequest) setResults([]);
        })
        .finally(() => {
          if (requestId.current === currentRequest) setLoading(false);
        });
    }, 220);
    return () => clearTimeout(timeout);
  }, [focused, includeAnywhere, locale, query, value]);

  if (value) {
    return (
      <View>
        <Text className="text-sm font-bold text-slate-800">{label}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value.name}. ${t("change")}`}
          onPress={() => {
            onChange(null);
            setQuery("");
            setFocused(true);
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
          accessibilityLabel={label}
          value={query}
          onFocus={() => {
            setFocused(true);
            setLoading(Boolean(query.trim() || includeAnywhere));
          }}
          onChangeText={(text) => {
            setQuery(text);
            setFocused(true);
            setLoading(Boolean(text.trim() || includeAnywhere));
          }}
          autoCapitalize="words"
          autoCorrect={false}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          className="h-14 flex-1 text-base text-slate-950"
        />
        {loading ? <ActivityIndicator color="#0B6EFD" /> : null}
      </View>

      {focused && (query.trim() || includeAnywhere) ? (
        <View className="mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {!loading && !results.length ? (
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
                  onChange(location);
                  setFocused(false);
                  setResults([]);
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
