import Link from "next/link";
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
import { readFilterParams } from "@/lib/search-filter-params";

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
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>,
  ) => translate(locale, key, values);
  const { values: filterValues, urlParams: filterParams } =
    readFilterParams(params);
  const parsedFilters = tripFiltersSchema.safeParse(filterValues);
  // Con filtros incoherentes se avisa y se busca sin ellos.
  const filters = parsedFilters.success ? parsedFilters.data : {};
  const hasFilters = Object.values(filters).some(
    (value) => value !== undefined,
  );
  const hasSearch = Boolean(
    params.origen ||
    params.destino ||
    params.departureDate ||
    params.flexibleMonth ||
    hasFilters,
  );
  const searchValues = {
    origen: params.origen,
    origenLabel: params.origenLabel,
    destino: params.destino,
    destinoLabel: params.destinoLabel,
    departureDate: params.departureDate,
    returnDate: params.returnDate,
    flexibleMonth: params.flexibleMonth,
  };
  const searchOnly = Object.fromEntries(
    Object.entries(searchValues).filter((entry): entry is [string, string] =>
      Boolean(entry[1]),
    ),
  );
  const page = await findTripCardPage(getDatabase(), {
    ...filters,
    origin: params.origen,
    destination: params.destino,
    departureDate: params.departureDate,
    returnDate: params.returnDate,
    flexibleMonth: params.flexibleMonth,
    locale,
    cursor: params.cursor,
    limit: 12,
    includeTotal: hasSearch,
  });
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
              keepParams={filterParams}
              values={{
                origin: params.origen,
                originLabel: params.origenLabel,
                destination: params.destino,
                destinationLabel: params.destinoLabel,
                departureDate: params.departureDate,
                returnDate: params.returnDate,
                flexibleMonth: params.flexibleMonth,
              }}
            />
          </div>
          <SearchFilters
            key={new URLSearchParams(filterParams).toString()}
            locale={locale}
            values={filterParams}
            searchParams={searchOnly}
            invalid={!parsedFilters.success}
          />
        </div>
      </section>
      <section className="px-5 py-10 md:py-12">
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
                origin: params.origen,
                destination: params.destino,
                departureDate: params.departureDate,
                returnDate: params.returnDate,
                flexibleMonth: params.flexibleMonth,
                ...(parsedFilters.success ? filterValues : {}),
              }}
            />
          </div>
        ) : (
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
        )}
      </section>
    </main>
  );
}
