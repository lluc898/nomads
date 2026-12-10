export type DateRange = {
  departureDate: string;
  returnDate: string;
};

export type DateRangeSelection = DateRange & { complete: boolean };

export type MonthGridCell = {
  day: number | null;
  isoDate: string | null;
};

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function formatShortDate(
  value: string,
  locale: string,
  includeYear = false,
): string {
  const [year, month, day] = value.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(new Date(year, month - 1, day));
}

export function buildMonthGrid(
  year: number,
  month: number,
  options: { sixWeeks?: boolean } = {},
): MonthGridCell[] {
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weekCount = options.sixWeeks
    ? 6
    : Math.ceil((firstWeekday + daysInMonth) / 7);

  return Array.from({ length: weekCount * 7 }, (_, index) => {
    const day = index - firstWeekday + 1;
    if (day < 1 || day > daysInMonth) return { day: null, isoDate: null };
    return {
      day,
      isoDate: toIsoDate(new Date(year, month, day)),
    };
  });
}

export function nextDateRange(
  current: DateRange,
  picked: string,
): DateRangeSelection {
  if (!current.departureDate || current.returnDate) {
    return { departureDate: picked, returnDate: "", complete: false };
  }
  if (picked < current.departureDate) {
    return { departureDate: picked, returnDate: "", complete: false };
  }
  return {
    departureDate: current.departureDate,
    returnDate: picked,
    complete: true,
  };
}
