import { describe, expect, it } from "vitest";

import {
  missingTripSearchFields,
  parseTripSearch,
  serializeTripSearch,
} from "./trip-search";

const search = {
  origin: {
    id: "country:ES",
    kind: "country" as const,
    name: "España",
    subtitle: "174 aeropuertos",
    code: "ES",
    countryCode: "ES",
  },
  destination: {
    id: "anywhere",
    kind: "anywhere" as const,
    name: "Cualquier lugar",
    subtitle: "Explora todos los destinos",
    code: null,
    countryCode: null,
  },
  dates: {
    dateMode: "flexible" as const,
    flexibleMonth: "2027-06",
  },
};

describe("trip search route params", () => {
  it("accepts explicit exploration without a route or dates", () => {
    expect(parseTripSearch({ mode: "explore" })).toEqual({ mode: "explore" });
  });

  it("preserves the complete search selection", () => {
    expect(parseTripSearch(serializeTripSearch(search))).toEqual({
      mode: "search",
      selection: search,
    });
  });

  it("accepts a normal search submitted from exploration", () => {
    expect(
      parseTripSearch({ mode: "search", ...serializeTripSearch(search) }),
    ).toEqual({ mode: "search", selection: search });
  });

  it("treats missing or malformed route params as expired searches", () => {
    expect(parseTripSearch({})).toBeNull();
    const params = serializeTripSearch(search);
    expect(parseTripSearch({ ...params, dates: undefined })).toBeNull();
    expect(parseTripSearch({ ...params, origin: "not-json" })).toBeNull();
  });

  it("requires a single exact value to enable exploration", () => {
    expect(parseTripSearch({ mode: ["explore", "explore"] })).toBeNull();
    expect(parseTripSearch({ mode: "unknown" })).toBeNull();
  });
});

describe("missingTripSearchFields", () => {
  it("lists every empty field in on-screen order", () => {
    expect(
      missingTripSearchFields({ origin: null, destination: null, dates: null }),
    ).toEqual(["origin", "destination", "dates"]);
  });

  it("returns only what is still pending", () => {
    expect(
      missingTripSearchFields({
        origin: search.origin,
        destination: null,
        dates: search.dates,
      }),
    ).toEqual(["destination"]);
    expect(missingTripSearchFields(search)).toEqual([]);
  });
});
