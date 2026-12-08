import { describe, expect, it } from "vitest";

import { tripFiltersSchema } from "./trip-filters";

describe("tripFiltersSchema", () => {
  it("convierte los parámetros y descarta los vacíos", () => {
    expect(
      tripFiltersSchema.parse({
        minBudget: "10.50",
        maxBudget: "",
        minParticipants: "2",
        includeExpired: "true",
        unlimitedCapacity: null,
      }),
    ).toEqual({
      minBudget: 10.5,
      minParticipants: 2,
      includeExpired: true,
    });
  });

  it.each([
    { minBudget: "-1" },
    { maxBudget: "abc" },
    { minBudget: "1e3" },
    { minParticipants: "1.5" },
    { minAvailableSpots: "9999999999" },
    { includeExpired: "si" },
    { minBudget: "20", maxBudget: "10" },
    { minParticipants: "3", maxParticipants: "2" },
    { minCapacity: "8", maxCapacity: "4" },
    { unlimitedCapacity: "true", maxCapacity: "4" },
  ])("rechaza %o", (input) => {
    expect(tripFiltersSchema.safeParse(input).success).toBe(false);
  });
});
