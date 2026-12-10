import { describe, expect, it } from "vitest";

import {
  translate,
  usernameSchema,
  validationErrorText,
} from "@viajeroshub/shared";

describe("mobile validation messages", () => {
  it("shows an invalid uppercase username in the active locale", () => {
    const result = usernameSchema.safeParse("Upper-Case");
    expect(result.success).toBe(false);
    if (result.success) return;

    expect(
      validationErrorText(
        (key) => translate("en", key),
        result.error.issues[0]?.message,
        translate("en", "profileSaveError"),
      ),
    ).toBe("Use only lowercase letters, numbers, and underscores.");
  });
});
