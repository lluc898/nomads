"use client";

import { useEffect, useState } from "react";

import { ShareIcon } from "@/components/icons";

type ShareFeedback = { kind: "copied" } | { kind: "manual"; url: string };

export function ShareTripButton({
  slug,
  title,
  label,
  copiedLabel,
  manualCopyLabel,
}: {
  slug: string;
  title: string;
  label: string;
  copiedLabel: string;
  manualCopyLabel: string;
}) {
  const [feedback, setFeedback] = useState<ShareFeedback | null>(null);
  const copied = feedback?.kind === "copied";
  const manualUrl = feedback?.kind === "manual" ? feedback.url : null;

  useEffect(() => {
    if (feedback?.kind !== "copied") return;
    const timeout = window.setTimeout(() => setFeedback(null), 2_000);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  async function share() {
    const url = `${window.location.origin}/viajes/${slug}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text: title, url });
        setFeedback(null);
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }

    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setFeedback({ kind: "copied" });
    } catch {
      setFeedback({ kind: "manual", url });
    }
  }

  return (
    <div className="flex min-w-0 flex-col items-end gap-2">
      <button
        type="button"
        onClick={share}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-200 bg-white px-3.5 text-sm font-bold text-[#0857C9] shadow-sm transition hover:border-[#0B6EFD] hover:bg-blue-50"
      >
        <ShareIcon className="size-5 shrink-0" />
        <span>{copied ? copiedLabel : label}</span>
      </button>
      <p className="sr-only" role="status" aria-live="polite">
        {copied ? copiedLabel : manualUrl ? manualCopyLabel : null}
      </p>
      {manualUrl ? (
        <label className="grid w-64 max-w-full gap-1 rounded-xl border border-blue-200 bg-white p-2 text-sm font-semibold text-slate-950">
          {manualCopyLabel}
          <input
            type="text"
            readOnly
            value={manualUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-2 font-normal select-text focus-visible:outline-2 focus-visible:outline-[#0B6EFD]"
          />
        </label>
      ) : null}
    </div>
  );
}
