"use client";

import { supportedLocales } from "@viajeroshub/shared";

import { useI18n } from "./i18n-provider";
import { ChevronDownIcon, GlobeIcon } from "./icons";

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  const select = (
    <select
      aria-label={t("language")}
      value={locale}
      onChange={(event) => setLocale(event.target.value as typeof locale)}
      className={
        compact
          ? "min-h-11 cursor-pointer appearance-none rounded-lg border-0 bg-transparent pr-7 pl-9 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
          : "min-h-11 cursor-pointer appearance-none rounded-xl border border-slate-300 bg-white pr-9 pl-9 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
      }
    >
      {supportedLocales.map((option) => (
        <option key={option.code} value={option.code}>
          {option.label}
        </option>
      ))}
    </select>
  );

  if (compact) {
    return (
      <span className="relative inline-flex items-center text-slate-600">
        <GlobeIcon className="pointer-events-none absolute left-2 size-5" />
        {select}
        <ChevronDownIcon className="pointer-events-none absolute right-2 size-4" />
      </span>
    );
  }

  return (
    <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
      {t("language")}
      <span className="relative flex items-center text-slate-600">
        <GlobeIcon className="pointer-events-none absolute left-3 size-5" />
        {select}
        <ChevronDownIcon className="pointer-events-none absolute right-3 size-4" />
      </span>
    </label>
  );
}
