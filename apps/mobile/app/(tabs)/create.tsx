import { Feather } from "@expo/vector-icons";
import {
  createTripErrorStep,
  apiErrorCodeFrom,
  apiErrorText,
  formatDateRange,
  formatPrice,
  linkFieldErrors,
  validationErrorText,
  type TravelLocation,
  type TripDateSelection,
  type TripLinkInput,
} from "@viajeroshub/shared";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  type TextInputInstance,
  View,
  type ScrollViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { LocationPicker } from "@/components/location-picker";
import {
  TravelDatePicker,
  type TravelDatePickerHandle,
} from "@/components/travel-date-picker";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";
import { useTabBarInset } from "@/lib/tab-bar-inset";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import {
  missingTripSearchFields,
  type TripSearchField,
} from "@/lib/trip-search";

type EditableLink = TripLinkInput & { key: string };

export default function CreateScreen() {
  const tabBarInset = useTabBarInset();
  const { createTrip } = useAuth();
  const { locale, t } = useI18n();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const originRef = useRef<TextInputInstance>(null);
  const destinationRef = useRef<TextInputInstance>(null);
  const datesRef = useRef<TravelDatePickerHandle>(null);
  const [step, setStep] = useState(0);
  const [origin, setOrigin] = useState<TravelLocation | null>(null);
  const [destination, setDestination] = useState<TravelLocation | null>(null);
  const [dates, setDates] = useState<TripDateSelection | null>(null);
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [maxParticipants, setMaxParticipants] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [links, setLinks] = useState<EditableLink[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStep, setErrorStep] = useState<number | null>(null);
  const [showLinkErrors, setShowLinkErrors] = useState(false);
  const [attemptedRoute, setAttemptedRoute] = useState(false);
  const missingRouteFields = missingTripSearchFields({
    origin,
    destination,
    dates: dates?.dateMode === "exact" ? dates : null,
  });
  const titles = [
    t("routeAndDates"),
    t("tripDetails"),
    t("bookingLinks"),
    t("privacy"),
    t("reviewAndPublish"),
  ];

  const budgetValue = budget ? Number(budget.replace(",", ".")) : null;

  function go(next: number) {
    setError(null);
    setErrorStep(null);
    setAttemptedRoute(false);
    setStep(next);
    scrollRef.current?.scrollTo?.({ y: 0, animated: !reduceMotion });
  }

  function advance() {
    if (step === 0 && missingRouteFields.length > 0) {
      setAttemptedRoute(true);
      setError(null);
      const firstMissing = missingRouteFields[0];
      if (firstMissing) focusRouteField(firstMissing);
      return;
    }
    if (step === 2) {
      const invalid = links.some((link) => {
        const errors = linkFieldErrors(link);
        return errors.name || errors.url;
      });
      setShowLinkErrors(invalid);
      if (invalid) {
        setError(t("linkRequired"));
        return;
      }
    }
    go(Math.min(4, step + 1));
  }

  function focusRouteField(field: TripSearchField) {
    if (field === "origin") originRef.current?.focus();
    else if (field === "destination") destinationRef.current?.focus();
    else datesRef.current?.open();
  }

  async function submit() {
    if (
      pending ||
      !origin ||
      !destination ||
      !dates ||
      dates.dateMode !== "exact"
    )
      return;
    setPending(true);
    setError(null);
    setErrorStep(null);
    try {
      const trip = await createTrip({
        origin: origin.id as `country:${string}` | `airport:${number}`,
        destination: destination.id as
          `country:${string}` | `airport:${number}`,
        departureDate: dates.departureDate,
        returnDate: dates.returnDate,
        description,
        visibility,
        budget: budgetValue,
        maxParticipants: maxParticipants ? Number(maxParticipants) : null,
        links: links.map(({ name, type, url }) => ({ name, type, url })),
      });
      setStep(0);
      setOrigin(null);
      setDestination(null);
      setDates(null);
      setDescription("");
      setBudget("");
      setMaxParticipants("");
      setVisibility("public");
      setLinks([]);
      setShowLinkErrors(false);
      setError(null);
      setErrorStep(null);
      setPending(false);
      router.replace(`/trips/${trip.slug}?published=1`);
    } catch (caught) {
      console.warn("Trip publication failed", caught);
      const fieldError = createTripErrorStep(caught);
      setError(
        validationErrorText(
          t,
          fieldError?.message,
          apiErrorText(t, apiErrorCodeFrom(caught), t("publishError")),
        ),
      );
      setErrorStep(fieldError?.step ?? null);
      setPending(false);
    }
  }

  function updateLink(key: string, patch: Partial<TripLinkInput>) {
    setLinks((current) =>
      current.map((link) => (link.key === key ? { ...link, ...patch } : link)),
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerClassName="px-5 pb-12"
          contentContainerStyle={{ paddingBottom: tabBarInset }}
          keyboardShouldPersistTaps="handled"
        >
          <Text className="pt-3 text-3xl font-extrabold tracking-tight text-slate-950">
            {t("createTrip")}
          </Text>
          <View
            accessible
            accessibilityRole="header"
            accessibilityLabel={`${t("stepOfTotal", { current: step + 1, total: 5 })}. ${titles[step]}`}
            className="mt-5 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-1">
                <Text className="text-sm font-bold text-brand-600">
                  {t("stepOfTotal", { current: step + 1, total: 5 })}
                </Text>
                <Text className="mt-1 text-xl font-extrabold text-slate-950">
                  {titles[step]}
                </Text>
              </View>
              <Text className="font-bold text-slate-500">
                {Math.round(((step + 1) / 5) * 100)}%
              </Text>
            </View>
            <View className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <View
                className="h-full rounded-full bg-brand-500"
                style={{ width: `${((step + 1) / 5) * 100}%` }}
              />
            </View>
          </View>

          {step === 0 ? (
            <View className="mt-4 gap-5 rounded-3xl border border-slate-200 bg-white p-5">
              <LocationPicker
                label={t("from")}
                placeholder={t("countryAirport")}
                value={origin}
                onChange={setOrigin}
                inputRef={originRef}
                invalid={
                  attemptedRoute && missingRouteFields.includes("origin")
                }
              />
              {attemptedRoute && missingRouteFields.includes("origin") ? (
                <RouteFieldError message={t("searchMissingOrigin")} />
              ) : null}
              <LocationPicker
                label={t("to")}
                placeholder={t("countryAirport")}
                value={destination}
                onChange={setDestination}
                inputRef={destinationRef}
                invalid={
                  attemptedRoute && missingRouteFields.includes("destination")
                }
              />
              {attemptedRoute && missingRouteFields.includes("destination") ? (
                <RouteFieldError message={t("searchMissingDestination")} />
              ) : null}
              <TravelDatePicker
                ref={datesRef}
                exactOnly
                initialValue={dates}
                onChange={setDates}
                invalid={attemptedRoute && missingRouteFields.includes("dates")}
              />
              {attemptedRoute && missingRouteFields.includes("dates") ? (
                <RouteFieldError
                  message={
                    dates?.dateMode === "flexible"
                      ? t("routeRequired")
                      : t("searchMissingDates")
                  }
                />
              ) : null}
            </View>
          ) : null}

          {step === 1 ? (
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-5">
              <FieldLabel first text={t("description")} />
              <TextInput
                accessibilityLabel={t("description")}
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={3000}
                placeholder={t("descriptionPlaceholder")}
                placeholderTextColor="#94A3B8"
                textAlignVertical="top"
                className="mt-2 min-h-32 rounded-xl border border-slate-300 p-4 text-base text-slate-950"
              />
              <FieldLabel text={t("budgetOptional")} />
              <View className="mt-2 h-14 flex-row items-center rounded-xl border border-slate-300 px-4">
                <TextInput
                  accessibilityLabel={`${t("budgetOptional")}, ${t("perPersonSuffix")}`}
                  value={budget}
                  onChangeText={setBudget}
                  keyboardType="decimal-pad"
                  placeholder="480"
                  placeholderTextColor="#94A3B8"
                  className="h-14 flex-1 text-base text-slate-950"
                />
                <Text aria-hidden className="ml-2 text-base text-slate-500">
                  {t("perPersonSuffix")}
                </Text>
              </View>
              <FieldLabel text={t("groupSizeOptional")} />
              <TextInput
                accessibilityLabel={t("groupSizeOptional")}
                value={maxParticipants}
                onChangeText={setMaxParticipants}
                keyboardType="number-pad"
                placeholder="2-50"
                placeholderTextColor="#94A3B8"
                className="mt-2 h-14 rounded-xl border border-slate-300 px-4 text-base text-slate-950"
              />
            </View>
          ) : null}

          {step === 2 ? (
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-5">
              <Text className="text-sm leading-5 text-slate-600">
                {t("bookingLinksHelp")}
              </Text>
              {links.map((link, index) => {
                const number = index + 1;
                const errors = showLinkErrors
                  ? linkFieldErrors(link)
                  : { name: false, url: false };
                return (
                  <View
                    key={link.key}
                    className="mt-4 rounded-2xl bg-slate-50 p-4"
                  >
                    <View className="flex-row items-center justify-between">
                      <Text
                        accessibilityRole="header"
                        className="text-sm font-bold text-slate-800"
                      >
                        {t("linkNumber", { n: number })}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t("removeLinkNumber", {
                          n: number,
                        })}
                        onPress={() =>
                          setLinks((current) =>
                            current.filter((item) => item.key !== link.key),
                          )
                        }
                        className="h-11 min-w-11 flex-row items-center justify-center gap-1.5 rounded-xl px-2 active:bg-red-50"
                      >
                        <Feather
                          aria-hidden
                          name="trash-2"
                          size={18}
                          color="#DC2626"
                        />
                        <Text className="font-bold text-red-600">
                          {t("remove")}
                        </Text>
                      </Pressable>
                    </View>
                    <FieldLabel text={t("linkName")} spacing="mt-3" />
                    <TextInput
                      accessibilityLabel={t("linkName")}
                      value={link.name}
                      onChangeText={(name) => updateLink(link.key, { name })}
                      placeholderTextColor="#94A3B8"
                      className={`mt-2 h-14 rounded-xl border bg-white px-4 text-base text-slate-950 ${errors.name ? "border-red-600" : "border-slate-300"}`}
                    />
                    {errors.name ? (
                      <Text className="mt-1 text-xs font-semibold text-red-700">
                        {t("linkNameInvalid")}
                      </Text>
                    ) : null}
                    <SegmentedRadio
                      label={t("linkType")}
                      value={link.type}
                      options={["flight", "accommodation"]}
                      onChange={(type) => updateLink(link.key, { type })}
                    />
                    <FieldLabel text={t("linkUrl")} spacing="mt-4" />
                    <TextInput
                      accessibilityLabel={t("linkUrl")}
                      value={link.url}
                      onChangeText={(url) => updateLink(link.key, { url })}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      placeholder="https://"
                      placeholderTextColor="#94A3B8"
                      className={`mt-2 h-14 rounded-xl border bg-white px-4 text-base text-slate-950 ${errors.url ? "border-red-600" : "border-slate-300"}`}
                    />
                    {errors.url ? (
                      <Text className="mt-1 text-xs font-semibold text-red-700">
                        {t("linkUrlInvalid")}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
              <Pressable
                accessibilityRole="button"
                disabled={links.length >= 20}
                onPress={() =>
                  setLinks((current) => [
                    ...current,
                    {
                      key: String(Date.now()),
                      name: "",
                      type: "flight",
                      url: "",
                    },
                  ])
                }
                className="mt-4 min-h-12 items-center justify-center rounded-xl border border-blue-200 active:bg-brand-50 disabled:opacity-50"
              >
                <Text className="font-bold text-brand-600">
                  + {t("addLink")}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {step === 3 ? (
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-5">
              <SegmentedRadio
                label={t("privacy")}
                value={visibility}
                options={["public", "private"]}
                onChange={setVisibility}
              />
            </View>
          ) : null}

          {step === 4 ? (
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-5">
              <Text className="leading-6 text-slate-600">
                {t("reviewSummary")}
              </Text>
              <ReviewRow
                label={t("routeAndDates")}
                value={`${origin?.name ?? "-"} → ${destination?.name ?? "-"}\n${dates?.dateMode === "exact" ? formatDateRange(dates.departureDate, dates.returnDate, locale) : "-"}`}
                onEdit={() => go(0)}
              />
              <ReviewRow
                label={t("tripDetails")}
                value={
                  [
                    description,
                    budgetValue !== null && Number.isFinite(budgetValue)
                      ? formatPrice(budgetValue, "EUR", locale)
                      : "",
                    maxParticipants,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "-"
                }
                onEdit={() => go(1)}
              />
              <ReviewRow
                label={t("bookingLinks")}
                value={
                  links.length ? links.map((link) => link.name).join(", ") : "-"
                }
                onEdit={() => go(2)}
              />
              <ReviewRow
                label={t("privacy")}
                value={t(visibility)}
                onEdit={() => go(3)}
              />
            </View>
          ) : null}

          {error ? (
            <View className="mt-4 rounded-xl bg-red-50 p-4">
              <Text
                accessibilityRole="alert"
                className="text-sm font-semibold leading-5 text-red-700"
              >
                {error}
              </Text>
              {errorStep !== null ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => go(errorStep)}
                  className="mt-2 min-h-11 justify-center self-start"
                >
                  <Text className="font-bold text-brand-600">
                    {t("fixStep", { step: titles[errorStep] ?? "" })}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          <View className="mt-5 flex-row gap-3">
            {step > 0 ? (
              <Pressable
                accessibilityRole="button"
                disabled={pending}
                onPress={() => go(step - 1)}
                className="min-h-14 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white"
              >
                <Text className="font-bold text-slate-700">{t("back")}</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={pending}
              onPress={step === 4 ? submit : advance}
              className="min-h-14 flex-[2] items-center justify-center rounded-xl bg-brand-500 px-4 active:bg-brand-600 disabled:opacity-50"
            >
              {pending ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-base font-bold text-white">
                  {step === 4 ? t("publishTrip") : t("next")}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FieldLabel({
  text,
  first = false,
  spacing = "mt-5",
}: {
  text: string;
  /** First field of a card: the card padding already provides the spacing. */
  first?: boolean;
  spacing?: "mt-3" | "mt-4" | "mt-5";
}) {
  return (
    <Text
      className={`text-sm font-bold text-slate-800 ${first ? "" : spacing}`}
    >
      {text}
    </Text>
  );
}

function RouteFieldError({ message }: { message: string }) {
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="-mt-3 text-xs font-semibold text-red-700"
    >
      {message}
    </Text>
  );
}

function SegmentedRadio<
  T extends "public" | "private" | "flight" | "accommodation",
>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  const { t } = useI18n();
  return (
    <View
      accessible={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="mt-4"
    >
      <Text className="mb-2 text-sm font-bold text-slate-800">{label}</Text>
      <View className="flex-row rounded-xl bg-slate-100 p-1">
        {options.map((option) => {
          const checked = value === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={`${label}, ${t(option)}`}
              onPress={() => onChange(option)}
              className={`min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-lg border-2 ${checked ? "border-brand-500 bg-white" : "border-transparent"}`}
            >
              <Feather
                name={checked ? "check-circle" : "circle"}
                size={18}
                color={checked ? "#0857C9" : "#64748B"}
              />
              <Text
                className={`font-bold ${checked ? "text-brand-600" : "text-slate-600"}`}
              >
                {t(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ReviewRow({
  label,
  value,
  onEdit,
}: {
  label: string;
  value: string;
  onEdit: () => void;
}) {
  const { t } = useI18n();
  return (
    <View className="mt-5 flex-row items-start gap-3 border-t border-slate-100 pt-5">
      <View className="flex-1">
        <Text className="text-sm font-bold text-slate-500">{label}</Text>
        <Text className="mt-1 font-semibold text-slate-900">{value}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onEdit}
        className="min-h-11 justify-center rounded-xl px-3"
      >
        <Text className="font-bold text-brand-600">{t("edit")}</Text>
      </Pressable>
    </View>
  );
}
