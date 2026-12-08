import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { useAuth } from "@/lib/auth-context";
import {
  emptyFocusList,
  focusListFor,
  loadFailed,
  loadSucceeded,
  startLoad,
  type FocusList,
} from "@/lib/focus-list";

/** `fetchItems` must be stable (useCallback): a new one triggers a reload. */
export function useFocusList<T>(fetchItems: () => Promise<T[]>) {
  const owner = useAuth().profile?.id ?? null;
  const [state, setState] = useState<FocusList<T>>(() => emptyFocusList(owner));
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    setState((current) => startLoad(current, owner));
    try {
      const items = await fetchItems();
      if (request === latestRequest.current)
        setState((current) => loadSucceeded(current, owner, items));
    } catch (caught) {
      console.warn("List load failed", caught);
      if (request === latestRequest.current)
        setState((current) => loadFailed(current, owner));
    }
  }, [fetchItems, owner]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const { items, failed } = focusListFor(state, owner);

  return {
    items,
    failed,
    loading: items === null && !failed,
    reload,
  };
}
