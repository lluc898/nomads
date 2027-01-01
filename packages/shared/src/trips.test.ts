import { describe, expect, it } from "vitest";

import {
  createTripInputSchema,
  searchTripsSchema,
  tripDateSelectionSchema,
  tripDetailSchema,
} from "./trips";

describe("trip contracts", () => {
  it("accepts exact departure and return dates without travelers", () => {
    const result = searchTripsSchema.parse({
      origin: "airport:123",
      departureDate: "2027-04-10",
      returnDate: "2027-04-18",
    });
    expect(result).toEqual({
      origin: "airport:123",
      departureDate: "2027-04-10",
      returnDate: "2027-04-18",
    });
  });

  it("accepts a whole flexible month", () => {
    expect(
      searchTripsSchema.parse({
        destination: "anywhere",
        flexibleMonth: "2027-08",
      }),
    ).toMatchObject({ flexibleMonth: "2027-08" });
  });

  it("rejects a return date before departure", () => {
    const result = searchTripsSchema.safeParse({
      departureDate: "2027-04-18",
      returnDate: "2027-04-10",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "trip_return_before_departure",
      );
    }
    const exactSelection = tripDateSelectionSchema.safeParse({
      dateMode: "exact",
      departureDate: "2027-04-18",
      returnDate: "2027-04-10",
    });
    expect(exactSelection.success).toBe(false);
    if (!exactSelection.success) {
      expect(exactSelection.error.issues[0]?.message).toBe(
        "trip_return_before_departure",
      );
    }
    const createdTrip = createTripInputSchema.safeParse({
      origin: "airport:1",
      destination: "country:FR",
      departureDate: "2027-04-18",
      returnDate: "2027-04-10",
    });
    expect(createdTrip.success).toBe(false);
    if (!createdTrip.success) {
      expect(createdTrip.error.issues[0]?.message).toBe(
        "trip_return_before_departure",
      );
    }
  });

  it("accepts independently optional mobile search fields", () => {
    expect(searchTripsSchema.parse({ origin: "country:ES" })).toEqual({
      origin: "country:ES",
    });
    expect(
      searchTripsSchema.parse({
        origin: "airport:123",
        destination: "anywhere",
        departureDate: "2099-06-10",
        returnDate: "2099-06-17",
      }),
    ).toMatchObject({ origin: "airport:123", destination: "anywhere" });
  });

  it.each([
    { origin: "country:usa" },
    { destination: "airport:1.5" },
    { departureDate: "2027-02-29" },
    { flexibleMonth: "2027-13" },
    { departureDate: "0000-01-01" },
    { flexibleMonth: "0000-01" },
    { departureDate: "2027-06-11", returnDate: "2027-06-10" },
  ])("rejects malformed search fields: %o", (input) => {
    expect(searchTripsSchema.safeParse(input).success).toBe(false);
  });

  it.each(["1899-12-31", "2101-01-01"])(
    "rejects exact dates outside supported years: %s",
    (departureDate) => {
      expect(
        createTripInputSchema.safeParse({
          origin: "airport:1",
          destination: "country:FR",
          departureDate,
          returnDate: departureDate,
        }).success,
      ).toBe(false);
    },
  );

  it.each(["1899-12", "2101-01"])(
    "rejects flexible months outside supported years: %s",
    (flexibleMonth) => {
      expect(searchTripsSchema.safeParse({ flexibleMonth }).success).toBe(
        false,
      );
    },
  );

  it("accepts dates and months at both supported year boundaries", () => {
    expect(
      searchTripsSchema.safeParse({ departureDate: "1900-01-01" }).success,
    ).toBe(true);
    expect(
      searchTripsSchema.safeParse({ flexibleMonth: "2100-12" }).success,
    ).toBe(true);
  });

  it("accepts exact routes with typed booking links", () => {
    const result = createTripInputSchema.parse({
      origin: "airport:1",
      destination: "country:FR",
      departureDate: "2027-06-10",
      returnDate: "2027-06-17",
      description: "Una semana por la costa.",
      visibility: "public",
      budget: 850,
      maxParticipants: 4,
      links: [
        {
          name: "Vuelo desde Palma",
          type: "flight",
          url: "https://example.com/flight",
        },
      ],
    });
    expect(result.links[0]?.type).toBe("flight");
  });

  it("uses stable codes for unsafe links and identical locations", () => {
    const unsafeLink = createTripInputSchema.safeParse({
      origin: "airport:1",
      destination: "country:FR",
      departureDate: "2027-06-10",
      returnDate: "2027-06-17",
      links: [{ name: "Enlace", type: "flight", url: "http://example.com" }],
    });
    const sameLocation = createTripInputSchema.safeParse({
      origin: "airport:1",
      destination: "airport:1",
      departureDate: "2027-06-10",
      returnDate: "2027-06-17",
    });
    expect(unsafeLink.success).toBe(false);
    expect(sameLocation.success).toBe(false);
    if (!unsafeLink.success) {
      expect(unsafeLink.error.issues[0]?.message).toBe(
        "trip_link_https_required",
      );
    }
    if (!sameLocation.success) {
      expect(sameLocation.error.issues[0]?.message).toBe(
        "trip_origin_equals_destination",
      );
    }
  });

  it("accepts a native-safe trip detail without provider URLs", () => {
    const detail = tripDetailSchema.parse({
      id: "48fdfc49-3ae4-4dd6-a053-a05e37bb0692",
      slug: "palma-paris",
      status: "published",
      destinationImage: null,
      origin: "Palma de Mallorca (PMI)",
      destination: "París (CDG)",
      departureDate: "2027-06-10",
      returnDate: "2027-06-17",
      description: "Una semana en París.",
      visibility: "public",
      budget: 850,
      currency: "EUR",
      maxParticipants: 4,
      availablePlaces: 3,
      isFull: false,
      canViewPrivateContent: true,
      viewerMembershipStatus: "none",
      creator: { name: "Lluc", username: "lluc" },
      links: [
        {
          id: "860d88cc-b251-47f5-bc25-93694a854b4d",
          name: "Vuelo desde Palma",
          type: "flight",
          href: "/go/860d88cc-b251-47f5-bc25-93694a854b4d",
        },
      ],
      participants: [],
      pendingRequests: [],
    });
    expect(detail.links[0]).toEqual({
      id: "860d88cc-b251-47f5-bc25-93694a854b4d",
      name: "Vuelo desde Palma",
      type: "flight",
      href: "/go/860d88cc-b251-47f5-bc25-93694a854b4d",
    });
    expect(detail.returnDateIsPast).toBe(false);
    expect(detail.viewerJoinAvailableAt).toBeNull();
    expect(
      tripDetailSchema.parse({
        ...detail,
        viewerMembershipStatus: "rejected",
        viewerJoinAvailableAt: "2027-05-01T10:30:00.000Z",
      }).viewerJoinAvailableAt,
    ).toBe("2027-05-01T10:30:00.000Z");
    expect(
      tripDetailSchema.safeParse({
        ...detail,
        viewerJoinAvailableAt: "2027-05-01T10:30:00+02:00",
      }).success,
    ).toBe(false);
  });
});
