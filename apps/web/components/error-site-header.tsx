"use client";

import Link from "next/link";

import { useI18n } from "./i18n-provider";
import { LanguageSelector } from "./language-selector";
import { Logo } from "./logo";
import { LinkPendingIndicator } from "./pending-indicator";

/**
 * Cabecera para el error boundary. No lee la sesión ni la base de datos (a
 * diferencia de `SiteHeader`), así que no puede volver a fallar dentro del
 * propio estado de error.
 */
export function ErrorSiteHeader() {
  const { t } = useI18n();
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 rounded-2xl border border-slate-200/90 bg-white/95 px-2 shadow-[0_10px_35px_rgba(15,23,42,.10)] backdrop-blur-xl sm:px-4 lg:px-5">
        <Logo />
        <nav
          className="ml-10 hidden items-center text-sm font-semibold text-slate-600 lg:flex"
          aria-label={t("mainNavigation")}
        >
          <Link
            href="/buscar"
            className="rounded-lg px-3 py-2.5 transition hover:bg-slate-100 hover:text-slate-950"
          >
            {t("navExplore")}
            <LinkPendingIndicator />
          </Link>
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <div className="hidden sm:block">
            <LanguageSelector compact />
          </div>
          <Link
            href="/crear"
            className="inline-flex min-h-11 items-center rounded-xl bg-[#0B6EFD] px-3 text-xs font-bold whitespace-nowrap text-white transition hover:bg-[#0857C9] min-[360px]:px-4 min-[360px]:text-sm"
          >
            {t("navCreate")}
          </Link>
        </div>
      </div>
    </header>
  );
}
