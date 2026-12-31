"use client";

import type { TravelLocation } from "@viajeroshub/shared";
import { useEffect, useMemo, useRef, useState } from "react";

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
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);
  const listboxId = `${name}-options`;
  const showPopup = open && !selectedId;
  const canSearch = showPopup && (Boolean(query.trim()) || includeAnywhere);
  const search = useMemo(
    () => (canSearch ? { query, locale, includeAnywhere, attempt } : null),
    [attempt, canSearch, includeAnywhere, locale, query],
  );
  const [response, setResponse] = useState<
    { search: NonNullable<typeof search> } & (
      { status: "success"; locations: TravelLocation[] } | { status: "error" }
    )
  >();
  const currentResponse = response?.search === search ? response : undefined;
  const loading = search !== null && !currentResponse;
  const error = currentResponse?.status === "error";
  const results =
    currentResponse?.status === "success" ? currentResponse.locations : [];

  useEffect(() => {
    if (!search) return;

    const currentRequest = ++requestId.current;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: search.query,
          locale: search.locale,
        });
        if (search.includeAnywhere) params.set("includeAnywhere", "true");
        const response = await fetch(`/api/locations?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error("No se han podido buscar ubicaciones.");
        const locations = (await response.json()) as TravelLocation[];
        if (requestId.current === currentRequest) {
          setResponse({ search, status: "success", locations });
          setActiveIndex(0);
        }
      } catch {
        if (requestId.current === currentRequest)
          setResponse({ search, status: "error" });
      }
    }, 220);

    return () => {
      requestId.current = currentRequest + 1;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [search]);

  function choose(location: TravelLocation) {
    setSelectedId(location.id);
    setQuery(location.name);
    setOpen(false);
  }

  return (
    <div
      className="relative min-w-0 flex-1 border-b border-slate-200 md:border-r md:border-b-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && showPopup) {
          inputRef.current?.focus();
          setOpen(false);
        }
      }}
    >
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
            ref={inputRef}
            value={query}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={showPopup}
            aria-controls={results.length ? listboxId : undefined}
            aria-activedescendant={
              results[activeIndex] ? `${listboxId}-${activeIndex}` : undefined
            }
            aria-autocomplete="list"
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setSelectedId("");
              setQuery(event.target.value);
              setOpen(true);
            }}
            onKeyDown={(event) => {
              const activeLocation = results[activeIndex];
              if (!results.length) return;
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) =>
                  Math.min(index + 1, results.length - 1),
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              } else if (event.key === "Enter" && activeLocation) {
                event.preventDefault();
                choose(activeLocation);
              }
            }}
            className="mt-0.5 w-full bg-transparent text-[15px] font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-500"
          />
        </span>
      </label>

      <p className="sr-only" role="status" aria-live="polite">
        {loading
          ? t("searchingLocations")
          : error
            ? t("locationsError")
            : currentResponse?.status === "success"
              ? results.length
                ? t("locationResults", { count: results.length })
                : t("noLocations")
              : ""}
      </p>

      {showPopup ? (
        <div className="absolute top-[calc(100%+8px)] left-0 z-50 max-h-80 w-full min-w-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl md:w-[420px]">
          {loading ? (
            <p className="px-3 py-4 text-sm text-slate-600">
              {t("searchingLocations")}
            </p>
          ) : error ? (
            <div className="px-3 py-2">
              <p className="text-sm text-red-700">{t("locationsError")}</p>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  inputRef.current?.focus();
                  setAttempt((value) => value + 1);
                }}
                className="mt-1 min-h-11 rounded-lg px-3 text-sm font-bold text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                {t("retry")}
              </button>
            </div>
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
              {currentResponse ? t("noLocations") : t("typeLocation")}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
