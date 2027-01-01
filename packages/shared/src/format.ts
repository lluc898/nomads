import { translate, type SupportedLocale } from "./i18n";

/**
 * Formats an indicative price with the locale's currency rules and no
 * decimals. Falls back to "<amount> <ISO code>" when the runtime does not
 * recognise the currency code.
 */
export function formatPrice(
  amount: number,
  currency: string,
  locale: SupportedLocale,
) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
}

/**
 * CLDR "one" category for whole counts in the supported locales. Implemented
 * by hand because Hermes (React Native) does not ship Intl.PluralRules.
 */
export function isSingular(count: number, locale: SupportedLocale) {
  return locale === "fr" ? count === 0 || count === 1 : count === 1;
}

function pluralKey<One extends string, Other extends string>(
  count: number,
  locale: SupportedLocale,
  one: One,
  other: Other,
) {
  return isSingular(count, locale) ? one : other;
}

export function formatPlaces(count: number, locale: SupportedLocale) {
  return translate(
    locale,
    pluralKey(count, locale, "placesAvailableOne", "placesAvailableOther"),
    { count },
  );
}

export function formatParticipants(count: number, locale: SupportedLocale) {
  return translate(
    locale,
    pluralKey(count, locale, "participantsCountOne", "participantsCountOther"),
    { count },
  );
}

export function formatNewChatMessages(count: number, locale: SupportedLocale) {
  return translate(
    locale,
    pluralKey(count, locale, "newChatMessagesOne", "newChatMessagesOther"),
    { count },
  );
}

export function formatNotificationBellLabel(
  count: number,
  locale: SupportedLocale,
) {
  if (count <= 0) return translate(locale, "notifications");
  return translate(
    locale,
    pluralKey(
      count,
      locale,
      "notificationsUnreadOne",
      "notificationsUnreadOther",
    ),
    { count },
  );
}

export function formatLocalDateTime(value: string, locale: SupportedLocale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

/** Formats two ISO calendar dates (YYYY-MM-DD) as "16 dic 2026 – 20 dic 2026". */
export function formatDateRange(
  start: string,
  end: string,
  locale: SupportedLocale,
) {
  const formatter = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${formatter.format(new Date(`${start}T00:00:00Z`))} – ${formatter.format(new Date(`${end}T00:00:00Z`))}`;
}
