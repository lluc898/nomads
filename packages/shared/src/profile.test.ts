import { describe, expect, it } from "vitest";

import {
  instagramHandleFromUrl,
  normalizeInstagramUrl,
  profileInputSchema,
  publicProfileSchema,
  usernameAvailabilitySchema,
  usernameSchema,
} from "./profile";

describe("usernameSchema", () => {
  it("normalizes usernames", () => {
    expect(usernameSchema.parse("  Lluc_Bosch ")).toBe("lluc_bosch");
  });

  it("rejects spaces and symbols", () => {
    expect(usernameSchema.safeParse("lluc bosch").success).toBe(false);
    const invalidFormat = usernameSchema.safeParse("lluc-bosch");
    expect(invalidFormat.success).toBe(false);
    if (!invalidFormat.success) {
      expect(invalidFormat.error.issues[0]?.message).toBe("username_format");
    }
    expect(usernameSchema.safeParse("@ab").success).toBe(false);
  });

  it("uses stable codes for length and reserved-name failures", () => {
    const tooShort = usernameSchema.safeParse("ab");
    const tooLong = usernameSchema.safeParse("a".repeat(25));
    const reserved = usernameSchema.safeParse("admin");
    expect(tooShort.success).toBe(false);
    expect(tooLong.success).toBe(false);
    expect(reserved.success).toBe(false);
    if (!tooShort.success) {
      expect(tooShort.error.issues[0]?.message).toBe("username_too_short");
    }
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe("username_too_long");
    }
    if (!reserved.success) {
      expect(reserved.error.issues[0]?.message).toBe("username_reserved");
    }
  });
});

describe("usernameAvailabilitySchema", () => {
  it("validates available and taken responses", () => {
    expect(usernameAvailabilitySchema.parse({ available: true })).toEqual({
      available: true,
    });
    expect(usernameAvailabilitySchema.parse({ available: false })).toEqual({
      available: false,
    });
  });

  it("rejects malformed responses", () => {
    expect(
      usernameAvailabilitySchema.safeParse({ available: "yes" }).success,
    ).toBe(false);
  });
});

describe("normalizeInstagramUrl", () => {
  it.each([
    ["lluc.bosch", "https://www.instagram.com/lluc.bosch/"],
    ["@lluc_bosch", "https://www.instagram.com/lluc_bosch/"],
    [
      "https://instagram.com/lluc.bosch/",
      "https://www.instagram.com/lluc.bosch/",
    ],
    ["", null],
  ])("normalizes %s", (input, expected) => {
    expect(normalizeInstagramUrl(input)).toBe(expected);
  });

  it("rejects non-Instagram and nested URLs", () => {
    for (const value of [
      "https://example.com/lluc",
      "https://instagram.com/p/publication",
    ]) {
      expect(() => normalizeInstagramUrl(value)).toThrow("instagram_invalid");
      const result = profileInputSchema.safeParse({
        username: "viajero_1",
        instagram: value,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe("instagram_invalid");
      }
    }
  });
});

describe("profileInputSchema", () => {
  it("validates the editable text fields", () => {
    const result = profileInputSchema.safeParse({
      username: "viajero_1",
      instagram: "@viajero.1",
    });

    expect(result.success).toBe(true);
  });
});

describe("publicProfileSchema", () => {
  it("validates a public traveler profile", () => {
    expect(
      publicProfileSchema.parse({
        name: "Lluc",
        username: "lluc_89",
        image: "/uploads/lluc.webp",
        instagramUrl: "https://www.instagram.com/lluc/",
      }),
    ).toMatchObject({ username: "lluc_89" });
  });
});

describe("instagramHandleFromUrl", () => {
  it("shows the stored profile URL as an @handle", () => {
    expect(instagramHandleFromUrl("https://www.instagram.com/pirba/")).toBe(
      "@pirba",
    );
    expect(instagramHandleFromUrl("https://instagram.com/lluc.bosch")).toBe(
      "@lluc.bosch",
    );
  });

  it("round-trips with normalizeInstagramUrl", () => {
    const stored = normalizeInstagramUrl("@viajero_1");
    expect(normalizeInstagramUrl(instagramHandleFromUrl(stored))).toBe(stored);
  });

  it("returns an empty string without a value and leaves unknown values intact", () => {
    expect(instagramHandleFromUrl(null)).toBe("");
    expect(instagramHandleFromUrl("  ")).toBe("");
    expect(instagramHandleFromUrl("https://example.com/pirba/")).toBe(
      "https://example.com/pirba/",
    );
  });
});
