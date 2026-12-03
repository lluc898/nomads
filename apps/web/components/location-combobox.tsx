"use client";

import type { TravelLocation } from "@viajeroshub/shared";
import { useEffect, useRef, useState } from "react";

import { GlobeIcon, MapPinIcon, PlaneIcon } from "@/components/icons";
import { useI18n } from "@/components/i18n-provider";

type LocationComboboxProps = {
  label: string;
  name: string;
  placeholder: string;
  includeAnywhere?: boolean;
  initialId?: string;
  initialLabel?: string;
};

export function LocationCombobox({
  label,
  name,
  placeholder,
  includeAnywhere = false,
  initialId = "",
  initialLabel = "",
}: LocationComboboxProps) {
  const { locale, t } = useI18n();
  const [query, setQuery] = useState(initialLabel);
  const [selectedId, setSelectedId] = useState(initialId);
  const [results, setResults] = useState<TravelLocation[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const requestId = useRef(0);
  const listboxId = `${name}-options`;

  useEffect(() => {
    if (!open || selectedId) return;
    if (!query.trim() && !includeAnywhere) return;

    const currentRequest = ++requestId.current;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setLoading(true);
      try {
        const search = new URLSearchParams({ q: query, locale });
        if (includeAnywhere) search.set("includeAnywhere", "true");
        const response = await fetch(`/api/locations?${search}`, {
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error("No se han podido buscar ubicaciones.");
        const locations = (await response.json()) as TravelLocation[];
        if (requestId.current === currentRequest) {
          setResults(locations);
          setActiveIndex(0);
        }
      } catch (error) {
        if (!(error instanceof Error && error.name === "AbortError"))
          setResults([]);
      } finally {
        if (requestId.current === currentRequest) setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [includeAnywhere, locale, open, query, selectedId]);

  function choose(location: TravelLocation) {
    setSelectedId(location.id);
    setQuery(location.name);
    setOpen(false);
  }

  return (
    <div className="relative min-w-0 flex-1 border-b border-slate-200 md:border-r md:border-b-0">
      <label className="group flex min-h-[68px] items-center gap-3 px-4 py-3 transition focus-within:ring-2 focus-within:ring-[#0B6EFD] focus-within:ring-inset hover:bg-slate-50">
        <span className="text-[#0B6EFD]">
          <MapPinIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-slate-500">
            {label}
          </span>
          <input type="hidden" name={name} value={selectedId} />
          <input
            type="hidden"
            name={`${name}Label`}
            value={selectedId ? query : ""}
          />
          <input
            value={query}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={
              open && !loading && results[activeIndex]
                ? `${listboxId}-${activeIndex}`
                : undefined
            }
            aria-autocomplete="list"
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onChange={(event) => {
              setSelectedId("");
              setQuery(event.target.value);
              if (!event.target.value.trim() && !includeAnywhere)
                setResults([]);
              setOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) =>
                  Math.min(index + 1, results.length - 1),
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              } else if (
                event.key === "Enter" &&
                open &&
                results[activeIndex]
              ) {
                event.preventDefault();
                choose(results[activeIndex]);
              } else if (event.key === "Escape") {
                setOpen(false);
              }
            }}
            className="mt-0.5 w-full bg-transparent text-[15px] font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-500"
          />
        </span>
      </label>

      <p className="sr-only" aria-live="polite">
        {open
          ? loading
            ? t("searchingLocations")
            : results.length
              ? t("locationResults", { count: results.length })
              : query.trim()
                ? t("noLocations")
                : ""
          : ""}
      </p>

      {open ? (
        <div className="absolute top-[calc(100%+8px)] left-0 z-50 max-h-80 w-full min-w-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl md:w-[420px]">
          {loading ? (
            <p className="px-3 py-4 text-sm text-slate-600">
              {t("searchingLocations")}
            </p>
          ) : results.length ? (
            <ul id={listboxId} role="listbox" aria-label={label}>
              {results.map((location, index) => (
                <li
                  key={location.id}
                  id={`${listboxId}-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(location)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left ${index === activeIndex ? "bg-blue-50" : "hover:bg-slate-50"}`}
                >
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600"
                  >
                    {location.kind === "airport" ? (
                      <PlaneIcon className="size-5" />
                    ) : location.kind === "country" ? (
                      <GlobeIcon className="size-5" />
                    ) : (
                      <MapPinIcon className="size-5" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-slate-900">
                      {location.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-600">
                      {location.subtitle}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-4 text-sm text-slate-600">
              {query.trim() ? t("noLocations") : t("typeLocation")}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
