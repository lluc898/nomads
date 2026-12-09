import { describe, expect, it } from "vitest";

import {
  originLocationIdSchema,
  parseLocationId,
  selectedLocationIdSchema,
  travelRouteSchema,
} from "./locations";

describe("travelRouteSchema", () => {
  it("accepts countries, airports and anywhere as destination", () => {
    expect(
      travelRouteSchema.parse({
        origin: "airport:123",
        destination: "country:ES",
      }),
    ).toEqual({ origin: "airport:123", destination: "country:ES" });
    expect(
      travelRouteSchema.parse({
        origin: "country:ES",
        destination: "anywhere",
      }),
    ).toEqual({ origin: "country:ES", destination: "anywhere" });
  });

  it("does not allow anywhere as origin", () => {
    expect(
      travelRouteSchema.safeParse({
        origin: "anywhere",
        destination: "country:FR",
      }).success,
    ).toBe(false);
  });
});

describe("parseLocationId", () => {
  it("converts public ids to persistence references", () => {
    expect(parseLocationId("country:ES")).toEqual({
      kind: "country",
      countryCode: "ES",
    });
    expect(parseLocationId("airport:42")).toEqual({
      kind: "airport",
      airportId: 42,
    });
    expect(parseLocationId("anywhere")).toEqual({ kind: "anywhere" });
  });
});

describe("airport location ids", () => {
  it.each([
    "airport:0",
    "airport:01",
    "airport:99999999999",
    "airport:2147483648",
  ])("rejects invalid airport ids in both location schemas: %s", (id) => {
    expect(originLocationIdSchema.safeParse(id).success).toBe(false);
    expect(selectedLocationIdSchema.safeParse(id).success).toBe(false);
  });

  it("accepts the largest signed PostgreSQL integer airport id", () => {
    expect(originLocationIdSchema.parse("airport:2147483647")).toBe(
      "airport:2147483647",
    );
    expect(selectedLocationIdSchema.parse("airport:1")).toBe("airport:1");
  });
});
