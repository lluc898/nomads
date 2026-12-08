"use client";

import { LocationCombobox } from "./location-combobox";
import { TravelDatePicker } from "./travel-date-picker";
import { SearchIcon } from "./icons";
import { useI18n } from "./i18n-provider";

export type SearchFormValues = {
  origin?: string;
  originLabel?: string;
  destination?: string;
  destinationLabel?: string;
  departureDate?: string;
  returnDate?: string;
  flexibleMonth?: string;
};

export function SearchForm({
  values = {},
  keepParams = {},
}: {
  values?: SearchFormValues;
  /** Parámetros de la URL que deben sobrevivir a una nueva búsqueda. */
  keepParams?: Record<string, string>;
}) {
  const { t } = useI18n();
  return (
    <form
      action="/buscar"
      className="rounded-2xl border border-white/60 bg-white shadow-[0_18px_50px_rgba(15,23,42,.18)] md:flex md:items-stretch"
    >
      {Object.entries(keepParams).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <LocationCombobox
        label={t("from")}
        name="origen"
        placeholder={t("countryAirport")}
        initialId={values.origin}
        initialLabel={values.originLabel}
      />
      <LocationCombobox
        label={t("to")}
        name="destino"
        placeholder={t("anywhere")}
        includeAnywhere
        initialId={values.destination}
        initialLabel={values.destinationLabel}
      />
      <TravelDatePicker
        initialDepartureDate={values.departureDate}
        initialReturnDate={values.returnDate}
        initialFlexibleMonth={values.flexibleMonth}
      />
      <div className="p-2.5 md:flex md:items-stretch">
        <button
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0B6EFD] px-5 font-bold text-white transition hover:bg-[#0857C9] md:w-auto"
          type="submit"
        >
          <SearchIcon className="size-[18px]" />
          <span className="md:hidden lg:inline">{t("searchTrips")}</span>
        </button>
      </div>
    </form>
  );
}
