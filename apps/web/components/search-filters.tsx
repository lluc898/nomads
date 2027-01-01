import {
  getTripFilterChips,
  translate,
  type SupportedLocale,
  type TripFilters,
} from "@viajeroshub/shared";
import Link from "next/link";

import {
  filterUrlNames,
  searchFilterRemovalHref,
} from "@/lib/search-filter-params";
import { LinkPendingIndicator } from "@/components/pending-indicator";

const inputClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6EFD]";
const checkboxClass =
  "flex min-h-11 items-center gap-3 text-sm font-semibold text-slate-700";

/** Panel de filtros de /buscar: un formulario GET, sin JavaScript. */
export function SearchFilters({
  locale,
  values,
  filters,
  searchParams,
  currentParams,
  invalid,
}: {
  locale: SupportedLocale;
  /** Filtros actuales con sus nombres de URL. */
  values: Record<string, string>;
  filters: TripFilters;
  /** Búsqueda de origen, destino y fechas que hay que conservar. */
  searchParams: Record<string, string>;
  currentParams: Record<string, string | string[] | undefined>;
  invalid: boolean;
}) {
  const t = (
    key: Parameters<typeof translate>[1],
    params?: Record<string, string | number>,
  ) => translate(locale, key, params);
  const chips = getTripFilterChips(filters, locale);
  const active = chips.length;
  const clearQuery = new URLSearchParams(searchParams).toString();

  function range(
    label: string,
    min: string,
    max: string,
    step: string,
    help?: string,
  ) {
    return (
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-bold text-slate-900">
          {label}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              [min, t("filterMin")],
              [max, t("filterMax")],
            ] as const
          ).map(([name, bound]) => (
            <input
              key={name}
              type="number"
              inputMode={step === "1" ? "numeric" : "decimal"}
              min="0"
              step={step}
              name={name}
              defaultValue={values[name]}
              placeholder={bound}
              aria-label={`${label}: ${bound}`}
              className={inputClass}
            />
          ))}
        </div>
        {help ? <p className="mt-1 text-xs text-slate-500">{help}</p> : null}
      </fieldset>
    );
  }

  const filterPanel = (
    <details
      open={invalid}
      className="mt-4 rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-bold text-[#0857C9]">
        {t("filters")}
        {active > 0 ? (
          <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-xs">
            {t("filtersActive", { count: active })}
          </span>
        ) : null}
      </summary>
      <form action="/buscar" className="border-t border-slate-100 p-4">
        {Object.entries(searchParams).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {invalid ? (
          <p role="alert" className="mb-4 text-sm font-semibold text-red-700">
            {t("filterInvalid")}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {range(
            t("filterPrice"),
            filterUrlNames.minBudget,
            filterUrlNames.maxBudget,
            "0.01",
            t("filterPriceHelp"),
          )}
          {range(
            t("filterMembers"),
            filterUrlNames.minParticipants,
            filterUrlNames.maxParticipants,
            "1",
          )}
          {range(
            t("filterCapacity"),
            filterUrlNames.minCapacity,
            filterUrlNames.maxCapacity,
            "1",
          )}
          <label className="block min-w-0">
            <span className="mb-2 block text-sm font-bold text-slate-900">
              {t("filterSpots")}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              name={filterUrlNames.minAvailableSpots}
              defaultValue={values[filterUrlNames.minAvailableSpots]}
              className={inputClass}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-col sm:flex-row sm:gap-6">
          <label className={checkboxClass}>
            <input
              type="checkbox"
              name={filterUrlNames.unlimitedCapacity}
              value="true"
              defaultChecked={
                values[filterUrlNames.unlimitedCapacity] === "true"
              }
              className="size-5 shrink-0 accent-[#0B6EFD]"
            />
            {t("filterUnlimitedOnly")}
          </label>
          <label className={checkboxClass}>
            <input
              type="checkbox"
              name={filterUrlNames.includeExpired}
              value="true"
              defaultChecked={values[filterUrlNames.includeExpired] === "true"}
              className="size-5 shrink-0 accent-[#0B6EFD]"
            />
            {t("filterIncludeExpired")}
          </label>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="submit"
            className="min-h-12 rounded-xl bg-[#0B6EFD] px-6 font-bold text-white hover:bg-[#0857C9]"
          >
            {t("filterApply")}
          </button>
          {active > 0 ? (
            <Link
              href={clearQuery ? `/buscar?${clearQuery}` : "/buscar"}
              className="inline-flex min-h-12 items-center justify-center rounded-xl px-4 font-bold text-[#0857C9] hover:bg-[#EAF3FF]"
            >
              {t("filterClear")}
              <LinkPendingIndicator />
            </Link>
          ) : null}
        </div>
      </form>
    </details>
  );

  return (
    <>
      {filterPanel}
      {active > 0 ? (
        <ul role="list" className="mt-2 flex flex-wrap gap-2">
          {chips.map(({ name, label }) => (
            <li key={name} className="min-w-0">
              <a
                href={searchFilterRemovalHref(currentParams, name)}
                aria-label={t("filterRemove", { name: label })}
                className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full border border-blue-200 bg-white px-3 text-sm font-semibold text-[#0857C9] hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6EFD]"
              >
                {label}
                <span aria-hidden="true" className="text-lg leading-none">
                  ×
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
