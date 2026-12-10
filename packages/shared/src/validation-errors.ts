import { translate, type SupportedLocale, type TranslationKey } from "./i18n";

export const validationErrorCodes = [
  "username_too_short",
  "username_too_long",
  "username_format",
  "username_reserved",
  "instagram_invalid",
  "trip_return_before_departure",
  "trip_origin_equals_destination",
  "trip_link_https_required",
] as const;

export type ValidationErrorCode = (typeof validationErrorCodes)[number];

const validationErrorTranslationKeys: Record<
  ValidationErrorCode,
  TranslationKey
> = {
  username_too_short: "usernameTooShort",
  username_too_long: "usernameTooLong",
  username_format: "usernameFormatInvalid",
  username_reserved: "usernameReserved",
  instagram_invalid: "instagramInvalid",
  trip_return_before_departure: "tripReturnBeforeDeparture",
  trip_origin_equals_destination: "tripOriginEqualsDestination",
  trip_link_https_required: "tripLinkHttpsRequired",
};

export type ValidationErrorTranslator = (key: TranslationKey) => string;

export function isValidationErrorCode(
  value: unknown,
): value is ValidationErrorCode {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(validationErrorTranslationKeys, value)
  );
}

export function validationErrorText(
  localeOrTranslate: SupportedLocale | ValidationErrorTranslator,
  code: unknown,
  fallback?: string,
): string {
  const t =
    typeof localeOrTranslate === "string"
      ? (key: TranslationKey) => translate(localeOrTranslate, key)
      : localeOrTranslate;
  return isValidationErrorCode(code)
    ? t(validationErrorTranslationKeys[code])
    : (fallback ?? t("unexpectedError"));
}
