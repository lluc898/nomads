"use client";

import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";

import { useI18n } from "./i18n-provider";

export function LinkPendingIndicator() {
  const { pending } = useLinkStatus();
  return pending ? <PendingIndicator /> : null;
}

export function FormPendingIndicator() {
  const { pending } = useFormStatus();
  return pending ? <PendingIndicator /> : null;
}

function PendingIndicator() {
  const { t } = useI18n();
  return (
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="ml-2 inline-flex items-center gap-2 text-xs font-semibold"
    >
      <span
        aria-hidden="true"
        className="size-3 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
      />
      <span className="sr-only">{t("loading")}</span>
    </span>
  );
}
