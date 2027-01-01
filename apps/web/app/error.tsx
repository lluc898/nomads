"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition } from "react";

import { ErrorSiteHeader } from "@/components/error-site-header";
import { useI18n } from "@/components/i18n-provider";

export default function RouteError({
  reset,
}: {
  error: unknown;
  reset: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();

  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 pt-32 pb-16 sm:pt-40 sm:pb-24">
      <ErrorSiteHeader />
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 text-center">
        <div role="alert">
          <h1 className="text-2xl font-extrabold text-slate-950">
            {t("unexpectedError")}
          </h1>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-[#0857C9] px-6 font-bold text-white hover:bg-blue-800"
            onClick={retry}
          >
            {t("retry")}
          </button>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-blue-200 px-6 font-bold text-[#0857C9] hover:bg-blue-50"
          >
            {t("backHome")}
          </Link>
        </div>
      </div>
    </main>
  );
}
