import Link from "next/link";
import { headers } from "next/headers";
import { findTripCardPage } from "@viajeroshub/database";
import { translate, tripFiltersSchema } from "@viajeroshub/shared";

import { SearchIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { SearchFilters } from "@/components/search-filters";
import { SearchForm } from "@/components/search-form";
import { SearchTripGrid } from "@/components/search-trip-grid";
import { SiteHeader } from "@/components/site-header";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { readFilterParams, readSearchParams } from "@/lib/search-filter-params";
import {
  checkRateLimit,
  RATE_LIMITS,
  rateLimitKey,
  trustedClientIp,
} from "@/lib/rate-limit";

export const runtime = "nodejs";

type SearchPageProps = {
  searchParams: Promise<{
    [name: string]: string | string[] | undefined;
    origen?: string;
    origenLabel?: string;
    destino?: string;
    destinoLabel?: string;
    departureDate?: string;
    returnDate?: string;
    flexibleMonth?: string;
    cursor?: string;
  }>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const locale = await getRequestLocale();
  const requestHeaders = await headers();
  const rate = checkRateLimit(
    rateLimitKey("GET /api/trips", trustedClientIp(requestHeaders)),
    RATE_LIMITS.tripSearch,
  );
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>,
  ) => translate(locale, key, values);
  const {
    values: filterValues,
    urlParams: filterParams,
    invalid: repeatedFilterParams,
  } = readFilterParams(params);
  const {
    values: searchValues,
    urlParams: searchParamsForUrl,
    invalid: invalidSearchParams,
  } = readSearchParams(params);
  const parsedFilters = tripFiltersSchema.safeParse(filterValues);
  // Con filtros incoherentes se avisa y se busca sin ellos.
  const filters = parsedFilters.success ? parsedFilters.data : {};
  const visibleFilterParams = parsedFilters.success ? filterParams : {};
  const hasFilters = Object.values(filters).some(
    (value) => value !== undefined && value !== false,
  );
  const hasSearch = Boolean(
    searchValues.origin ||
    searchValues.destination ||
    searchValues.departureDate ||
    searchValues.flexibleMonth ||
    hasFilters,
  );
  const searchOnly = searchParamsForUrl;
  const cursor = Array.isArray(params.cursor) ? undefined : params.cursor;
  const invalidParams =
    invalidSearchParams || repeatedFilterParams || !parsedFilters.success;
  const page = rate.allowed
    ? await findTripCardPage(getDatabase(), {
        ...filters,
        ...searchValues,
        locale,
        cursor,
        limit: 12,
        includeTotal: hasSearch,
      })
    : { items: [], nextCursor: null, total: 0 };
  const trips = page.items;

  return (
    <main className="min-h-screen bg-slate-50">
      <SiteHeader />
      <section className="bg-[#EAF3FF] px-5 pt-28 pb-8 md:pt-32">
        <div className="mx-auto max-w-7xl">
          <PageHeader
            eyebrow={hasSearch ? t("searchResults") : undefined}
            title={hasSearch ? t("yourTripOptions") : t("searchTrips")}
            actions={
              hasSearch ? (
                <p className="rounded-full bg-white px-4 py-2 text-sm font-bold text-[#0857C9] shadow-sm">
                  {t("resultsFound", { count: page.total ?? 0 })}
                </p>
              ) : null
            }
          />
          <div className="mt-6">
            <SearchForm
              keepParams={visibleFilterParams}
              values={{
                origin: searchValues.origin,
                originLabel: searchOnly.origenLabel,
                destination: searchValues.destination,
                destinationLabel: searchOnly.destinoLabel,
                departureDate: searchValues.departureDate,
                returnDate: searchValues.returnDate,
                flexibleMonth: searchValues.flexibleMonth,
              }}
            />
          </div>
          <SearchFilters
            key={new URLSearchParams(visibleFilterParams).toString()}
            locale={locale}
            values={visibleFilterParams}
            filters={filters}
            searchParams={searchOnly}
            currentParams={params}
            invalid={invalidParams}
          />
        </div>
      </section>
      <section className="px-5 py-10 md:py-12">
        {!rate.allowed ? (
          <p
            role="status"
            className="mx-auto mb-6 max-w-7xl rounded-xl bg-amber-50 p-4 text-amber-950"
          >
            {t("searchRateLimitNotice")}
          </p>
        ) : null}
        {trips.length ? (
          <div className="mx-auto max-w-7xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-950">
                  {t("availableTrips")}
                </h2>
              </div>
            </div>
            <SearchTripGrid
              key={new URLSearchParams({
                ...searchOnly,
                ...filterParams,
              }).toString()}
              initialPage={page}
              locale={locale}
              query={{
                ...searchValues,
                ...(parsedFilters.success ? filterValues : {}),
              }}
            />
          </div>
        ) : rate.allowed ? (
          <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-blue-50 text-[#0857C9]">
              <SearchIcon className="size-6" />
            </div>
            <h2 className="mt-5 text-2xl font-extrabold text-slate-950">
              {hasFilters
                ? t("noTripsFilters")
                : hasSearch
                  ? t("noTripsRoute")
                  : t("noTripsYet")}
            </h2>
            <p className="mx-auto mt-2 max-w-xl leading-6 text-slate-600">
              {hasFilters
                ? t("noTripsFiltersHelp")
                : hasSearch
                  ? t("noTripsHelp")
                  : t("noTripsYetHelp")}
            </p>
            <Link
              href="/crear"
              className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-[#0B6EFD] px-6 font-bold text-white hover:bg-[#0857C9]"
            >
              {t("createTrip")}
            </Link>
          </div>
        ) : null}
      </section>
    </main>
  );
}
