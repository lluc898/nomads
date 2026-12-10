import { translate, type SupportedLocale, type TranslationKey } from "./i18n";
import { z } from "zod";

export const apiErrorCodes = [
  "unauthorized",
  "session_expired",
  "invalid_request",
  "request_too_large",
  "rate_limited",
  "invalid_filters",
  "invalid_search",
  "profile_incomplete_create",
  "profile_incomplete_join",
  "departure_in_past",
  "invalid_trip",
  "trip_create_limit",
  "trip_create_failed",
  "invalid_trip_location",
  "profile_not_found",
  "trip_not_found",
  "request_not_found",
  "mobile_session_required",
  "invalid_push_token",
  "invalid_preferences",
  "invalid_format",
  "profile_invalid",
  "profile_conflict",
  "profile_save_failed",
  "link_expired",
  "invalid_message",
  "invalid_cursor",
  "trip_unavailable",
  "join_limit",
  "trip_full",
  "trip_owner_cannot_join",
  "trip_owner_cannot_leave",
  "trip_owner_required",
  "trip_already_archived",
  "participant_required",
  "chat_access_denied",
  "chat_not_found",
  "invalid_action",
  "invalid_notification",
  "invalid_username",
  "invalid_token",
  "unexpected_error",
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];
export const apiErrorCodeSchema = z.enum(apiErrorCodes);
export const profileFieldErrorCodes = [
  "username_fixed",
  "username_taken",
  "photo_required",
  "photo_too_large",
  "photo_invalid_type",
  "photo_invalid",
] as const;
export type ProfileFieldErrorCode = (typeof profileFieldErrorCodes)[number];
export const profileFieldErrorCodeSchema = z.enum(profileFieldErrorCodes);
export const profileFieldErrorsSchema = z.object({
  username: z.array(profileFieldErrorCodeSchema).optional(),
  photo: z.array(profileFieldErrorCodeSchema).optional(),
  instagram: z.array(profileFieldErrorCodeSchema).optional(),
});
export const apiErrorResponseSchema = z.object({
  message: z.string(),
  code: apiErrorCodeSchema,
  errors: z.unknown().optional(),
  fieldCodes: profileFieldErrorsSchema.optional(),
});
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

const apiErrorTranslationKeys: Record<ApiErrorCode, TranslationKey> = {
  unauthorized: "apiErrorUnauthorized",
  session_expired: "sessionExpired",
  invalid_request: "apiErrorInvalidRequest",
  request_too_large: "apiErrorRequestTooLarge",
  rate_limited: "apiErrorRateLimited",
  invalid_filters: "filterInvalid",
  invalid_search: "apiErrorInvalidSearch",
  profile_incomplete_create: "apiErrorProfileIncomplete",
  profile_incomplete_join: "apiErrorProfileIncomplete",
  departure_in_past: "apiErrorDeparturePast",
  invalid_trip: "apiErrorInvalidRequest",
  trip_create_limit: "tripCreationRateLimit",
  trip_create_failed: "apiErrorTripCreateFailed",
  invalid_trip_location: "apiErrorTripLocationNotFound",
  profile_not_found: "apiErrorProfileNotFound",
  trip_not_found: "apiErrorTripNotFound",
  request_not_found: "apiErrorRequestNotFound",
  mobile_session_required: "apiErrorMobileSessionRequired",
  invalid_push_token: "apiErrorInvalidRequest",
  invalid_preferences: "apiErrorInvalidRequest",
  invalid_format: "apiErrorInvalidRequest",
  profile_invalid: "apiErrorProfileInvalid",
  profile_conflict: "apiErrorProfileConflict",
  profile_save_failed: "profileSaveError",
  link_expired: "apiErrorLinkExpired",
  invalid_message: "apiErrorInvalidRequest",
  invalid_cursor: "apiErrorInvalidCursor",
  trip_unavailable: "tripUnavailable",
  join_limit: "apiErrorJoinLimit",
  trip_full: "tripFull",
  trip_owner_cannot_join: "apiErrorOwnerCannotJoin",
  trip_owner_cannot_leave: "apiErrorOwnerCannotLeave",
  trip_owner_required: "apiErrorTripOwnerRequired",
  trip_already_archived: "apiErrorTripAlreadyArchived",
  participant_required: "apiErrorParticipantRequired",
  chat_access_denied: "apiErrorChatAccessDenied",
  chat_not_found: "apiErrorChatNotFound",
  invalid_action: "apiErrorInvalidRequest",
  invalid_notification: "apiErrorInvalidRequest",
  invalid_username: "apiErrorInvalidRequest",
  invalid_token: "apiErrorInvalidRequest",
  unexpected_error: "unexpectedError",
};

const profileFieldErrorTranslationKeys: Record<
  ProfileFieldErrorCode,
  TranslationKey
> = {
  username_fixed: "usernameFixed",
  username_taken: "usernameTaken",
  photo_required: "photoRequired",
  photo_too_large: "photoSizeError",
  photo_invalid_type: "photoTypeError",
  photo_invalid: "apiErrorPhotoInvalid",
};

export type ApiErrorTranslator = (key: TranslationKey) => string;

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(apiErrorTranslationKeys, value)
  );
}

export function apiErrorText(
  localeOrTranslate: SupportedLocale | ApiErrorTranslator,
  code: unknown,
  fallback?: string,
): string {
  const t =
    typeof localeOrTranslate === "string"
      ? (key: TranslationKey) => translate(localeOrTranslate, key)
      : localeOrTranslate;
  return isApiErrorCode(code)
    ? t(apiErrorTranslationKeys[code])
    : (fallback ?? t("unexpectedError"));
}

export function apiErrorCodeFrom(error: unknown): unknown {
  return typeof error === "object" && error !== null && "code" in error
    ? error.code
    : undefined;
}

export function profileFieldErrorText(
  localeOrTranslate: SupportedLocale | ApiErrorTranslator,
  code: ProfileFieldErrorCode,
): string {
  const t =
    typeof localeOrTranslate === "string"
      ? (key: TranslationKey) => translate(localeOrTranslate, key)
      : localeOrTranslate;
  return t(profileFieldErrorTranslationKeys[code]);
}
