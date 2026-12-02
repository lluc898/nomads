import { Feather } from "@expo/vector-icons";
import type { TripDateSelection } from "@viajeroshub/shared";
import { useImperativeHandle, useState, type Ref } from "react";
import { Pressable, Text, View } from "react-native";

import { useI18n } from "@/lib/i18n-context";

type DateMode = "exact" | "flexible";

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function shortDate(value: string, locale: string) {
  const [year, month, day] = value.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  }).format(new Date(year, month - 1, day));
}

export type TravelDatePickerHandle = { open: () => void };

export function TravelDatePicker({
  onChange,
  exactOnly = false,
  initialValue = null,
  invalid = false,
  ref,
}: {
  onChange: (selection: TripDateSelection | null) => void;
  exactOnly?: boolean;
  initialValue?: TripDateSelection | null;
  invalid?: boolean;
  ref?: Ref<TravelDatePickerHandle>;
}) {
  const { locale, t } = useI18n();
  const today = new Date();
  const [expanded, setExpanded] = useState(false);
  useImperativeHandle(ref, () => ({ open: () => setExpanded(true) }), []);
  const [mode, setMode] = useState<DateMode>(initialValue?.dateMode ?? "exact");
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [departureDate, setDepartureDate] = useState(
    initialValue?.dateMode === "exact" ? initialValue.departureDate : "",
  );
  const [returnDate, setReturnDate] = useState(
    initialValue?.dateMode === "exact" ? initialValue.returnDate : "",
  );
  const [flexibleYear, setFlexibleYear] = useState(
    initialValue?.dateMode === "flexible"
      ? Number(initialValue.flexibleMonth.slice(0, 4))
      : today.getFullYear(),
  );
  const [flexibleMonth, setFlexibleMonth] = useState(
    initialValue?.dateMode === "flexible" ? initialValue.flexibleMonth : "",
  );
  const months = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat(locale, { month: "long" }).format(
      new Date(2026, index, 1),
    ),
  );
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(
      new Date(2026, 0, 5 + index),
    ),
  );

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: 42 }, (_, index) => {
    const day = index - firstWeekday + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });
  const todayIso = toIsoDate(today);
  const earliestMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const label =
    mode === "flexible"
      ? flexibleMonth
        ? `${months[Number(flexibleMonth.slice(5)) - 1]} ${flexibleMonth.slice(0, 4)}`
        : t("chooseMonth")
      : departureDate && returnDate
        ? `${shortDate(departureDate, locale)} – ${shortDate(returnDate, locale)}`
        : departureDate
          ? `${shortDate(departureDate, locale)} – ${t("chooseReturn")}`
          : t("chooseDates");

  function changeMode(nextMode: DateMode) {
    setMode(nextMode);
    onChange(
      nextMode === "exact" && departureDate && returnDate
        ? { dateMode: "exact", departureDate, returnDate }
        : nextMode === "flexible" && flexibleMonth
          ? { dateMode: "flexible", flexibleMonth }
          : null,
    );
  }

  function selectExactDate(value: string) {
    if (!departureDate || returnDate) {
      setDepartureDate(value);
      setReturnDate("");
      onChange(null);
      return;
    }
    if (value < departureDate) {
      setDepartureDate(value);
      onChange(null);
      return;
    }
    setReturnDate(value);
    onChange({ dateMode: "exact", departureDate, returnDate: value });
    setExpanded(false);
  }

  function moveMonth(amount: number) {
    setVisibleMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + amount, 1),
    );
  }

  return (
    <View>
      <Text className="mb-2 text-sm font-bold text-slate-800">{t("when")}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("when")}: ${label}`}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((current) => !current)}
        className={`min-h-14 flex-row items-center rounded-xl border bg-white px-4 active:bg-slate-50 ${invalid ? "border-red-600" : "border-slate-300"}`}
      >
        <Feather
          aria-hidden
          name="calendar"
          size={20}
          color="#0B6EFD"
          style={{ marginRight: 12 }}
        />
        <View className="flex-1">
          <Text className="text-xs font-semibold text-slate-500">
            {mode === "exact" ? t("exactDates") : t("flexibleMonth")}
          </Text>
          <Text
            className={`mt-0.5 ${
              departureDate || flexibleMonth
                ? "font-bold text-slate-950"
                : "text-slate-400"
            }`}
          >
            {label}
          </Text>
        </View>
        <Feather
          aria-hidden
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color="#64748B"
        />
      </Pressable>

      {expanded ? (
        <View className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          {!exactOnly ? (
            <View className="flex-row rounded-xl bg-slate-200 p-1">
              {(["exact", "flexible"] as const).map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: mode === option }}
                  onPress={() => changeMode(option)}
                  className={`min-h-11 flex-1 items-center justify-center rounded-lg ${
                    mode === option ? "bg-white" : "bg-transparent"
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      mode === option ? "text-brand-600" : "text-slate-600"
                    }`}
                  >
                    {option === "exact" ? t("exactDates") : t("flexibleMonth")}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {mode === "exact" ? (
            <View className="mt-4">
              <View className="mb-3 flex-row items-center justify-between">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("previousMonth")}
                  disabled={visibleMonth <= earliestMonth}
                  onPress={() => moveMonth(-1)}
                  className="h-11 w-11 items-center justify-center rounded-xl active:bg-slate-200 disabled:opacity-30"
                >
                  <Feather
                    aria-hidden
                    name="chevron-left"
                    size={22}
                    color="#334155"
                  />
                </Pressable>
                <Text className="font-extrabold text-slate-950">
                  {months[month]} {year}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("nextMonth")}
                  onPress={() => moveMonth(1)}
                  className="h-11 w-11 items-center justify-center rounded-xl active:bg-slate-200"
                >
                  <Feather
                    aria-hidden
                    name="chevron-right"
                    size={22}
                    color="#334155"
                  />
                </Pressable>
              </View>
              <View className="flex-row">
                {weekdays.map((weekday) => (
                  <View key={weekday} style={{ width: "14.2857%" }}>
                    <Text className="text-center text-xs font-bold text-slate-400">
                      {weekday}
                    </Text>
                  </View>
                ))}
              </View>
              <View className="mt-1 flex-row flex-wrap">
                {cells.map((day, index) => {
                  if (!day) {
                    return (
                      <View
                        key={`empty-${index}`}
                        className="h-11"
                        style={{ width: "14.2857%" }}
                      />
                    );
                  }
                  const value = toIsoDate(new Date(year, month, day));
                  const endpoint =
                    value === departureDate || value === returnDate;
                  const inRange =
                    Boolean(departureDate && returnDate) &&
                    value > departureDate &&
                    value < returnDate;
                  return (
                    <View key={value} style={{ width: "14.2857%" }}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={fullDate.format(
                          new Date(year, month, day),
                        )}
                        accessibilityState={{
                          disabled: value < todayIso,
                          selected: endpoint || inRange,
                        }}
                        disabled={value < todayIso}
                        onPress={() => selectExactDate(value)}
                        className="h-11 w-full items-center justify-center disabled:opacity-25"
                      >
                        {({ pressed }) => (
                          <View
                            className={`h-9 w-9 items-center justify-center rounded-full ${
                              endpoint
                                ? "bg-brand-500"
                                : inRange
                                  ? "bg-brand-50"
                                  : pressed
                                    ? "bg-slate-200"
                                    : "bg-transparent"
                            }`}
                          >
                            <Text
                              className={`text-sm font-semibold ${
                                endpoint ? "text-white" : "text-slate-700"
                              }`}
                            >
                              {day}
                            </Text>
                          </View>
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
              <Text className="mt-2 text-center text-xs text-slate-500">
                {departureDate && !returnDate
                  ? t("nowChooseReturn")
                  : t("chooseDepartureThenReturn")}
              </Text>
            </View>
          ) : (
            <View className="mt-4">
              <View className="mb-3 flex-row items-center justify-between">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("previousYear")}
                  disabled={flexibleYear <= today.getFullYear()}
                  onPress={() => setFlexibleYear((current) => current - 1)}
                  className="h-11 w-11 items-center justify-center rounded-xl active:bg-slate-200 disabled:opacity-30"
                >
                  <Feather
                    aria-hidden
                    name="chevron-left"
                    size={22}
                    color="#334155"
                  />
                </Pressable>
                <Text className="font-extrabold text-slate-950">
                  {flexibleYear}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("nextYear")}
                  onPress={() => setFlexibleYear((current) => current + 1)}
                  className="h-11 w-11 items-center justify-center rounded-xl active:bg-slate-200"
                >
                  <Feather
                    aria-hidden
                    name="chevron-right"
                    size={22}
                    color="#334155"
                  />
                </Pressable>
              </View>
              <View className="flex-row flex-wrap">
                {months.map((monthName, index) => {
                  const value = monthKey(flexibleYear, index);
                  const disabled =
                    value < monthKey(today.getFullYear(), today.getMonth());
                  const selected = value === flexibleMonth;
                  return (
                    <View
                      key={monthName}
                      className="p-1"
                      style={{ width: "33.333%" }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ disabled, selected }}
                        disabled={disabled}
                        onPress={() => {
                          setFlexibleMonth(value);
                          onChange({
                            dateMode: "flexible",
                            flexibleMonth: value,
                          });
                          setExpanded(false);
                        }}
                        className={`min-h-11 items-center justify-center rounded-xl border disabled:opacity-30 ${
                          selected
                            ? "border-brand-500 bg-brand-500"
                            : "border-slate-200 bg-white active:bg-brand-50"
                        }`}
                      >
                        <Text
                          className={`text-sm font-bold ${
                            selected ? "text-white" : "text-slate-700"
                          }`}
                        >
                          {monthName.slice(0, 3)}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
              <Text className="mt-2 text-center text-xs text-slate-500">
                {t("wholeMonthHelp")}
              </Text>
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}
