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
  const pendingLoad = useRef<{
    owner: string | null;
    fetchItems: () => Promise<T[]>;
    promise: Promise<void>;
  } | null>(null);

  const reload = useCallback(() => {
    const currentLoad = pendingLoad.current;
    if (currentLoad?.owner === owner && currentLoad.fetchItems === fetchItems) {
      return currentLoad.promise;
    }

    setState((current) => startLoad(current, owner));
    const promise = Promise.resolve().then(async () => {
      try {
        const items = await fetchItems();
        if (pendingLoad.current?.promise === promise)
          setState((current) => loadSucceeded(current, owner, items));
      } catch (caught) {
        console.warn("List load failed", caught);
        if (pendingLoad.current?.promise === promise)
          setState((current) => loadFailed(current, owner));
      } finally {
        if (pendingLoad.current?.promise === promise)
          pendingLoad.current = null;
      }
    });
    pendingLoad.current = { owner, fetchItems, promise };
    return promise;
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
