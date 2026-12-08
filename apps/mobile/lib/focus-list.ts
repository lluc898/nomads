/**
 * State of a list that is fetched again every time its screen gains focus.
 * `items` is null until the first successful load, and a reload never discards
 * it, so a visited tab keeps its content while it refreshes in the background.
 */
export type FocusList<T> = { items: T[] | null; failed: boolean };

export const emptyFocusList: FocusList<never> = { items: null, failed: false };

export function startLoad<T>(state: FocusList<T>): FocusList<T> {
  // Without data, retrying goes back to the loading state. With data, nothing
  // on screen changes until the request settles.
  return state.items === null ? emptyFocusList : state;
}

export function loadSucceeded<T>(items: T[]): FocusList<T> {
  return { items, failed: false };
}

export function loadFailed<T>(state: FocusList<T>): FocusList<T> {
  return { items: state.items, failed: true };
}
