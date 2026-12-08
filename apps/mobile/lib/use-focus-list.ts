import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import {
  emptyFocusList,
  loadFailed,
  loadSucceeded,
  startLoad,
  type FocusList,
} from "@/lib/focus-list";

/** `fetchItems` must be stable (useCallback): a new one triggers a reload. */
export function useFocusList<T>(fetchItems: () => Promise<T[]>) {
  const [state, setState] = useState<FocusList<T>>(emptyFocusList);
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    setState(startLoad);
    try {
      const items = await fetchItems();
      if (request === latestRequest.current) setState(loadSucceeded(items));
    } catch (caught) {
      console.warn("List load failed", caught);
      if (request === latestRequest.current) setState(loadFailed);
    }
  }, [fetchItems]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return {
    items: state.items,
    failed: state.failed,
    loading: state.items === null && !state.failed,
    reload,
  };
}
