import { describe, expect, it } from "vitest";

import { canShowTripJoinAction, isTripUnavailable } from "./trip-availability";

describe("trip availability", () => {
  it("hides membership actions after the return date", () => {
    expect(canShowTripJoinAction(true)).toBe(false);
    expect(canShowTripJoinAction(false)).toBe(true);
  });

  it("recognizes the API conflict fallback", () => {
    expect(
      isTripUnavailable(
        Object.assign(new Error("unavailable"), { code: "trip_unavailable" }),
      ),
    ).toBe(true);
    expect(isTripUnavailable(new Error("other error"))).toBe(false);
  });
});
