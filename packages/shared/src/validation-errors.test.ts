import { describe, expect, it } from "vitest";

import { supportedLocales, translate } from "./i18n";
import {
  isValidationErrorCode,
  validationErrorCodes,
  validationErrorText,
} from "./validation-errors";

describe("validation error translations", () => {
  it("has a non-empty translation for every validation code and locale", () => {
    for (const { code: locale } of supportedLocales) {
      for (const code of validationErrorCodes) {
        expect(validationErrorText(locale, code).trim()).not.toBe("");
      }
    }
  });

  it("translates known codes and uses a localized fallback for unknown ones", () => {
    expect(validationErrorText("en", "username_format")).toBe(
      translate("en", "usernameFormatInvalid"),
    );
    expect(validationErrorText("en", "unknown_code")).toBe(
      translate("en", "unexpectedError"),
    );
    expect(validationErrorText("en", undefined, "Try again.")).toBe(
      "Try again.",
    );
    expect(isValidationErrorCode("trip_origin_equals_destination")).toBe(true);
    expect(isValidationErrorCode("unknown_code")).toBe(false);
  });
});
