import {
  formatPlaces,
  formatPrice,
  translate,
  tripViewerRoleLabelKey,
  type SupportedLocale,
  type TripCard as TripCardData,
} from "@viajeroshub/shared";
import Image from "next/image";
import Link from "next/link";

import { ArrowRightIcon, CalendarIcon, UsersIcon } from "./icons";

const toneClasses = {
  sea: "from-[#0b6efd] via-[#24a5c7] to-[#9fe1d1]",
  sunset: "from-[#3446a8] via-[#da5f6a] to-[#ffc06b]",
  forest: "from-[#173c46] via-[#29705b] to-[#b7c98b]",
};

export function TripCard({
  trip,
  locale = "es",
  showViewerRole = false,
}: {
  trip: TripCardData;
  locale?: SupportedLocale;
  showViewerRole?: boolean;
}) {
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>,
  ) => translate(locale, key, values);
  const viewerRole = showViewerRole ? trip.viewerRole : undefined;
  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_16px_rgba(15,23,42,.05)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_35px_rgba(15,23,42,.12)]">
      <div
        className={`relative h-40 overflow-hidden bg-gradient-to-br ${toneClasses[trip.tone]} ${
          trip.status === "archived" ? "grayscale" : ""
        }`}
      >
        {trip.destinationImage ? (
          <Image
            src={trip.destinationImage.url}
            alt={trip.destinationImage.alt}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <>
            <div className="absolute -top-12 -right-7 size-40 rounded-full border border-white/25" />
            <div className="absolute -top-7 -right-2 size-28 rounded-full border border-white/25" />
          </>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/10" />
        <div className="absolute top-5 right-5 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-800 backdrop-blur">
          {trip.status === "archived"
            ? t("tripClosed")
            : trip.visibility === "public"
              ? t("public")
              : t("private")}
        </div>
        {trip.destinationImage ? (
          <a
            href={trip.destinationImage.sourceUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={t("photoCreditLabel", {
              author: trip.destinationImage.author,
              license: trip.destinationImage.license,
            })}
            title={`${trip.destinationImage.author} \u00B7 ${trip.destinationImage.license}`}
            className="absolute right-2 bottom-2 max-w-[70%] truncate rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white/90 hover:text-white"
          >
            {t("photoCredit", {
              author: trip.destinationImage.author,
              license: trip.destinationImage.license,
            })}
          </a>
        ) : null}
      </div>
      <div className="p-5">
        <p className="text-sm font-semibold text-[#0857C9]">
          {t("from")} {trip.origin}
        </p>
        <h3 className="mt-1 text-xl font-bold tracking-[-.025em] text-slate-950">
          {t("tripTo", { destination: trip.destination })}
        </h3>
        {viewerRole ? (
          <span
            className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
              viewerRole === "pending"
                ? "bg-amber-100 text-amber-900"
                : "bg-blue-50 text-blue-800"
            }`}
          >
            {t(tripViewerRoleLabelKey[viewerRole])}
          </span>
        ) : null}
        <div className="mt-4 space-y-2 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <CalendarIcon className="size-4 text-slate-400" />
            {trip.dateLabel}
          </p>
          <p className="flex items-center gap-2">
            <UsersIcon className="size-4 text-slate-400" />
            {trip.availablePlaces === null
              ? t("unlimited")
              : formatPlaces(trip.availablePlaces, locale)}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {trip.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
            >
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-4">
          <div>
            <span className="text-xs text-slate-500">{t("guidePrice")}</span>
            <p className="text-lg font-extrabold text-slate-950">
              {trip.priceFrom
                ? t("priceFrom", {
                    price: formatPrice(trip.priceFrom, trip.currency, locale),
                  })
                : trip.visibility === "private"
                  ? t("private")
                  : t("undefinedPrice")}
            </p>
          </div>
          <Link
            href={`/viajes/${trip.slug}`}
            className="flex min-h-11 items-center gap-1 rounded-xl bg-[#EAF3FF] px-4 text-sm font-bold text-[#0857C9] transition group-hover:bg-[#0B6EFD] group-hover:text-white"
          >
            {t("viewTrip")} <ArrowRightIcon className="size-4" />
          </Link>
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
          <span className="grid size-7 place-items-center rounded-full bg-slate-900 font-bold text-white">
            {trip.creator.initials}
          </span>
          {t("createdBy", { name: trip.creator.name })} · {trip.publishedLabel}
        </div>
      </div>
    </article>
  );
}
