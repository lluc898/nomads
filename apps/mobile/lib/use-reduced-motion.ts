import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Tracks the system setting and updates when it changes while the app is open. */
export function useReducedMotion() {
  // Avoid animating before the asynchronous system preference is available.
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let shouldApplyInitialPreference = true;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        shouldApplyInitialPreference = false;
        setReduceMotion(enabled);
      },
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (shouldApplyInitialPreference) setReduceMotion(enabled);
      })
      .catch(() => undefined);

    return () => {
      shouldApplyInitialPreference = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
