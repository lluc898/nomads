import { describe, expect, it } from "vitest";

import {
  buildMonthGrid,
  formatShortDate,
  monthKey,
  nextDateRange,
  toIsoDate,
} from "./calendar";

describe("calendar helpers", () => {
  it("formats a local date as ISO without converting through UTC", () => {
    expect(toIsoDate(new Date(2026, 0, 1))).toBe("2026-01-01");
  });

  it("starts Sunday and Monday months in the correct Monday-first columns", () => {
    const sundayStart = buildMonthGrid(2026, 2);
    expect(sundayStart.slice(0, 6)).toEqual(
      Array.from({ length: 6 }, () => ({ day: null, isoDate: null })),
    );
    expect(sundayStart[6]).toEqual({ day: 1, isoDate: "2026-03-01" });

    const mondayStart = buildMonthGrid(2026, 5);
    expect(mondayStart[0]).toEqual({ day: 1, isoDate: "2026-06-01" });
  });

  it("includes February 29 in leap years and not in common years", () => {
    const leapFebruary = buildMonthGrid(2024, 1);
    const commonFebruary = buildMonthGrid(2025, 1);

    expect(leapFebruary.filter((cell) => cell.day !== null)).toHaveLength(29);
    expect(leapFebruary.at(-1)).toEqual({ day: null, isoDate: null });
    expect(commonFebruary.filter((cell) => cell.day !== null)).toHaveLength(28);
    expect(commonFebruary.some((cell) => cell.isoDate === "2025-02-29")).toBe(
      false,
    );
  });

  it("keys December and the following January consistently", () => {
    expect(monthKey(2026, 11)).toBe("2026-12");
    expect(monthKey(2027, 0)).toBe("2027-01");
  });

  it("formats short dates in Spanish and English, with optional year", () => {
    expect(formatShortDate("2026-01-05", "es")).toBe("5 ene");
    expect(formatShortDate("2026-01-05", "en")).toBe("Jan 5");
    expect(formatShortDate("2025-01-05", "en", true)).toBe("Jan 5, 2025");
  });

  it.each([
    [
      "starts a new range without a departure",
      { departureDate: "", returnDate: "" },
      "2026-05-10",
      { departureDate: "2026-05-10", returnDate: "", complete: false },
    ],
    [
      "restarts a complete range",
      { departureDate: "2026-05-01", returnDate: "2026-05-04" },
      "2026-05-10",
      { departureDate: "2026-05-10", returnDate: "", complete: false },
    ],
    [
      "moves departure back when the picked date is earlier",
      { departureDate: "2026-05-10", returnDate: "" },
      "2026-05-08",
      { departureDate: "2026-05-08", returnDate: "", complete: false },
    ],
    [
      "completes the range when the picked date is later",
      { departureDate: "2026-05-10", returnDate: "" },
      "2026-05-12",
      { departureDate: "2026-05-10", returnDate: "2026-05-12", complete: true },
    ],
    [
      "accepts a return date equal to departure",
      { departureDate: "2026-05-10", returnDate: "" },
      "2026-05-10",
      { departureDate: "2026-05-10", returnDate: "2026-05-10", complete: true },
    ],
  ])("%s", (_description, current, picked, expected) => {
    expect(nextDateRange(current, picked)).toEqual(expected);
  });

  it("keeps mobile's fixed six-week grid when requested", () => {
    expect(buildMonthGrid(2026, 1, { sixWeeks: true })).toHaveLength(42);
  });
});
