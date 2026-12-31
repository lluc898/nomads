import { translate, type SupportedLocale, type TranslationKey } from "./i18n";
import {
  tripFilterNames,
  type TripFilterName,
  type TripFilters,
} from "./trip-filters";

const chipLabels = {
  minBudget: ["filterPrice", "filterMin"],
  maxBudget: ["filterPrice", "filterMax"],
  minParticipants: ["filterMembers", "filterMin"],
  maxParticipants: ["filterMembers", "filterMax"],
  minCapacity: ["filterCapacity", "filterMin"],
  maxCapacity: ["filterCapacity", "filterMax"],
  unlimitedCapacity: ["filterUnlimitedOnly"],
  minAvailableSpots: ["filterSpots"],
  includeExpired: ["filterIncludeExpired"],
} as const satisfies Record<
  TripFilterName,
  readonly [TranslationKey, TranslationKey?]
>;

export function getTripFilterChips(
  filters: TripFilters,
  locale: SupportedLocale,
) {
  const chips: { name: TripFilterName; label: string }[] = [];
  const numberFormat = new Intl.NumberFormat(locale);
  for (const name of tripFilterNames) {
    const value = filters[name];
    if (value === undefined || value === false) continue;

    const [labelKey, boundKey] = chipLabels[name];
    const label = translate(locale, labelKey);
    const bound = boundKey ? ` (${translate(locale, boundKey)})` : "";
    chips.push({
      name,
      label:
        typeof value === "number"
          ? `${label}${bound} ${numberFormat.format(value)}`
          : label,
    });
  }
  return chips;
}

export function removeTripFilter<Value>(
  filters: Readonly<Partial<Record<TripFilterName, Value>>>,
  name: TripFilterName,
) {
  const remaining = { ...filters };
  delete remaining[name];
  return remaining;
}
