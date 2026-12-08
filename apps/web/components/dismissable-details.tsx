"use client";

import { useEffect, useRef } from "react";

import { dismissDetails } from "@/lib/dismiss-details";

/** `<details>` para menús flotantes; los acordeones usan `<details>` a secas. */
export function DismissableDetails(
  props: Omit<React.ComponentPropsWithoutRef<"details">, "ref">,
) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => dismissDetails(ref.current!, document), []);
  return <details ref={ref} {...props} />;
}
