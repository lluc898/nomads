import { describe, expect, it } from "vitest";

import { supportedLocales, translate } from "./i18n";
import {
  apiErrorCodes,
  apiErrorText,
  isApiErrorCode,
  profileFieldErrorText,
} from "./api-errors";

describe("API error translations", () => {
  it("has a non-empty translation for every code in every locale", () => {
    for (const { code: locale } of supportedLocales) {
      for (const code of apiErrorCodes) {
        expect(apiErrorText(locale, code).trim()).not.toBe("");
      }
    }
  });

  it("translates known errors and falls back for missing or unknown codes", () => {
    expect(apiErrorText("en", "trip_unavailable")).toBe(
      translate("en", "tripUnavailable"),
    );
    expect(apiErrorText("en", "not_a_real_code")).toBe(
      translate("en", "unexpectedError"),
    );
    expect(apiErrorText("en", undefined)).toBe(
      translate("en", "unexpectedError"),
    );
    expect(isApiErrorCode("trip_unavailable")).toBe(true);
    expect(isApiErrorCode("not_a_real_code")).toBe(false);
  });

  it("translates known profile field failures", () => {
    expect(profileFieldErrorText("en", "username_taken")).toBe(
      translate("en", "usernameTaken"),
    );
  });
});
