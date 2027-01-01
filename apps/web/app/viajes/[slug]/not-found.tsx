"use client";

import Link from "next/link";

import { ErrorSiteHeader } from "@/components/error-site-header";
import { useI18n } from "@/components/i18n-provider";
import { LinkPendingIndicator } from "@/components/pending-indicator";

export default function TripNotFound() {
  const { t } = useI18n();

  return (
    <>
      <ErrorSiteHeader />
      <main className="min-h-screen bg-slate-50 px-5 pt-32 pb-16 sm:pt-40 sm:pb-24">
        <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-2xl font-extrabold text-slate-950">
            {t("tripNotFound")}
          </h1>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/buscar"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0857C9] px-6 font-bold text-white hover:bg-blue-800"
            >
              {t("navExplore")}
              <LinkPendingIndicator />
            </Link>
            <Link
              href="/crear"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-blue-200 px-6 font-bold text-[#0857C9] hover:bg-blue-50"
            >
              {t("navCreate")}
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
