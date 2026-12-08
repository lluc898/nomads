/**
 * State of a list that is fetched again every time its screen gains focus.
 * `items` is null until the first successful load, and a reload never discards
 * it, so a visited tab keeps its content while it refreshes in the background.
 *
 * The state belongs to one `owner` (the signed-in user's id, or null without a
 * session): nothing loaded for one owner is ever shown to another.
 */
export type FocusList<T> = {
  owner: string | null;
  items: T[] | null;
  failed: boolean;
};

export function emptyFocusList(owner: string | null): FocusList<never> {
  return { owner, items: null, failed: false };
}

/**
 * What `owner` may see. Applied while rendering, so another owner's items are
 * hidden from the very first frame, before any new request starts.
 */
export function focusListFor<T>(
  state: FocusList<T>,
  owner: string | null,
): FocusList<T> {
  return state.owner === owner ? state : emptyFocusList(owner);
}

export function startLoad<T>(
  state: FocusList<T>,
  owner: string | null,
): FocusList<T> {
  // Without data, retrying goes back to the loading state. With data, nothing
  // on screen changes until the request settles.
  const current = focusListFor(state, owner);
  return current.items === null ? emptyFocusList(owner) : current;
}

export function loadSucceeded<T>(
  state: FocusList<T>,
  owner: string | null,
  items: T[],
): FocusList<T> {
  // A late response for a previous owner is dropped.
  return state.owner === owner ? { owner, items, failed: false } : state;
}

export function loadFailed<T>(
  state: FocusList<T>,
  owner: string | null,
): FocusList<T> {
  return state.owner === owner ? { ...state, failed: true } : state;
}
