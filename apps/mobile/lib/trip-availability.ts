export function isTripUnavailable(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === "trip_unavailable"
  );
}

export function canShowTripJoinAction(returnDateIsPast: boolean): boolean {
  return !returnDateIsPast;
}
