import type { TripCard } from "@viajeroshub/shared";

export function appendUniqueTrips(
  current: TripCard[],
  nextPage: TripCard[],
): TripCard[] {
  const knownIds = new Set(current.map((trip) => trip.id));
  return [
    ...current,
    ...nextPage.filter((trip) => {
      if (knownIds.has(trip.id)) return false;
      knownIds.add(trip.id);
      return true;
    }),
  ];
}

export function beginSearchGeneration(
  generation: { current: number },
  setLoadingMore: (loading: boolean) => void,
  setLoadMoreError: (error: string | null) => void,
  setNextCursor: (cursor: string | null) => void,
): number {
  generation.current += 1;
  setLoadingMore(false);
  setLoadMoreError(null);
  setNextCursor(null);
  return generation.current;
}

export function canLoadMore({
  hasSearch,
  loading,
  loadingMore,
  nextCursor,
  refreshing,
}: {
  hasSearch: boolean;
  loading: boolean;
  loadingMore: boolean;
  nextCursor: string | null;
  refreshing: boolean;
}): boolean {
  return (
    hasSearch && nextCursor !== null && !loading && !refreshing && !loadingMore
  );
}

export async function runForCurrentGeneration<T>({
  getGeneration,
  onError,
  onFinally,
  onSuccess,
  request,
  requestedGeneration,
}: {
  getGeneration: () => number;
  onError: (error: unknown) => void;
  onFinally: () => void;
  onSuccess: (value: T) => void;
  request: () => Promise<T>;
  requestedGeneration: number;
}): Promise<void> {
  try {
    const value = await request();
    if (getGeneration() !== requestedGeneration) return;
    onSuccess(value);
  } catch (error) {
    if (getGeneration() !== requestedGeneration) return;
    onError(error);
  } finally {
    if (getGeneration() === requestedGeneration) onFinally();
  }
}
