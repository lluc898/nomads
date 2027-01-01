"use client";

import {
  formatConversationTime,
  formatLocalDateTime,
  type SupportedLocale,
} from "@viajeroshub/shared";
import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/**
 * Formatea un instante en la zona horaria del navegador. En el servidor (y
 * durante la hidratación) no se conoce esa zona, así que se deja un hueco
 * vacío y la hora aparece al montar, sin desajustes de hidratación.
 */
export function LocalTime({
  value,
  locale,
  variant,
  className,
}: {
  value: string;
  locale: SupportedLocale;
  variant: "conversation" | "full";
  className?: string;
}) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const text = mounted
    ? variant === "conversation"
      ? formatConversationTime(value, locale)
      : formatLocalDateTime(value, locale)
    : "";
  return (
    <time dateTime={value} className={className}>
      {text || " "}
    </time>
  );
}
