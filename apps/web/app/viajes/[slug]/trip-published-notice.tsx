"use client";

import { useEffect } from "react";

export function TripPublishedNotice({
  slug,
  text,
}: {
  slug: string;
  text: string;
}) {
  useEffect(() => {
    window.history.replaceState(
      window.history.state,
      "",
      `/viajes/${encodeURIComponent(slug)}`,
    );
  }, [slug]);

  return (
    <p
      role="status"
      aria-live="polite"
      className="mt-5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 font-semibold text-green-800"
    >
      {text}
    </p>
  );
}
