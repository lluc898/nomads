import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

let cachedPreference: boolean | undefined;
let preferencePromise: Promise<boolean> | undefined;
let preferenceVersion = 0;

/** Starts reading the system setting before a conditionally mounted screen needs it. */
export function preloadReducedMotionPreference() {
  if (!preferencePromise) {
    const versionAtStart = preferenceVersion;
    preferencePromise = AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (preferenceVersion === versionAtStart) cachedPreference = enabled;
        return cachedPreference ?? enabled;
      })
      .catch(() => cachedPreference ?? true);
  }
  return preferencePromise;
}

/** Tracks the system setting and updates when it changes while the app is open. */
export function useReducedMotion() {
  // Use the preloaded value synchronously when this screen mounts.
  const [reduceMotion, setReduceMotion] = useState(
    () => cachedPreference ?? true,
  );

  useEffect(() => {
    let versionAtStart = preferenceVersion;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        preferenceVersion += 1;
        versionAtStart = preferenceVersion;
        cachedPreference = enabled;
        preferencePromise = Promise.resolve(enabled);
        setReduceMotion(enabled);
      },
    );
    preloadReducedMotionPreference()
      .then((enabled) => {
        if (preferenceVersion === versionAtStart) setReduceMotion(enabled);
      })
      .catch(() => undefined);

    return () => {
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
