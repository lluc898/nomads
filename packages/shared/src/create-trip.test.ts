import { describe, expect, it } from "vitest";

import {
  createTripErrorStep,
  createTripFieldErrorStep,
  linkFieldErrors,
} from "./create-trip";

describe("linkFieldErrors", () => {
  it("accepts a named HTTPS link", () => {
    expect(
      linkFieldErrors({ name: "Vuelo Iberia", url: "https://iberia.com/x" }),
    ).toEqual({ name: false, url: false });
  });

  it("flags each invalid field separately", () => {
    expect(linkFieldErrors({ name: " ", url: "https://ok.com" })).toEqual({
      name: true,
      url: false,
    });
    expect(linkFieldErrors({ name: "Hotel", url: "http://ok.com" })).toEqual({
      name: false,
      url: true,
    });
    expect(
      linkFieldErrors({ name: "Hotel", url: "javascript:alert(1)" }),
    ).toEqual({ name: false, url: true });
  });
});

describe("createTripErrorStep", () => {
  it("returns the earliest step with a field error", () => {
    expect(
      createTripErrorStep({
        errors: {
          budget: ["Too big"],
          destination: ["El origen y el destino deben ser diferentes."],
        },
      }),
    ).toEqual({
      step: 0,
      message: "El origen y el destino deben ser diferentes.",
    });
    expect(createTripErrorStep({ errors: { links: ["Invalid"] } })).toEqual({
      step: 2,
      message: "Invalid",
    });
  });

  it("ignores network errors and unknown fields", () => {
    expect(createTripErrorStep(new TypeError("Network request failed"))).toBe(
      null,
    );
    expect(createTripErrorStep({ errors: { other: ["x"] } })).toBe(null);
    expect(createTripErrorStep({ errors: undefined })).toBe(null);
  });
});

describe("createTripFieldErrorStep", () => {
  it("uses only the field names of an errors object", () => {
    expect(
      createTripFieldErrorStep({ visibility: [], maxParticipants: ["x"] }),
    ).toBe(1);
    expect(createTripFieldErrorStep({ links: undefined })).toBe(2);
  });

  it("returns null without known fields", () => {
    expect(createTripFieldErrorStep(null)).toBe(null);
    expect(createTripFieldErrorStep("oops")).toBe(null);
    expect(createTripFieldErrorStep({ other: ["x"] })).toBe(null);
  });
});
