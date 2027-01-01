import { getTripDetail } from "@viajeroshub/database";
import { formatPlaces, formatPrice, translate } from "@viajeroshub/shared";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import {
  BedIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  MessagesIcon,
  PlaneIcon,
} from "@/components/icons";
import { SiteHeader } from "@/components/site-header";
import { UserAvatar } from "@/components/user-avatar";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";

import { TripMembership } from "./trip-membership";
import { ShareTripButton } from "./share-trip-button";
import { TripPublishedNotice } from "./trip-published-notice";
import { hasViewableTripWithSlug } from "./route-exists";

export default async function TripDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ published?: string }>;
}) {
  const locale = await getRequestLocale();
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>,
  ) => translate(locale, key, values);
  const session = await getSession();
  const { slug } = await params;
  if (!(await hasViewableTripWithSlug(slug))) notFound();
  const trip = await getTripDetail(
    getDatabase(),
    slug,
    locale,
    session?.user?.id,
  );
  if (!trip) notFound();
  const isPublishedNow = (await searchParams).published === "1";
  const hasChatAccess =
    trip.viewerMembershipStatus === "owner" ||
    trip.viewerMembershipStatus === "approved" ||
    trip.viewerMembershipStatus === "left" ||
    trip.viewerMembershipStatus === "expired";
  const details = (
    <>
      <p className="text-sm text-slate-600">
        {t("createdBy", {
          name: trip.creator?.name ?? trip.creator?.username ?? "ViajerosHub",
        })}
      </p>
      {trip.budget !== null ? (
        <p className="mt-5 text-sm text-slate-600">
          {t("guidePrice")}
          <span className="mt-1 block text-2xl font-extrabold text-slate-950">
            {formatPrice(trip.budget, trip.currency, locale)}
          </span>
        </p>
      ) : null}
      <p className="mt-5 text-sm text-slate-600">
        {t("places")}
        <span className="mt-1 block font-bold text-slate-900">
          {trip.isFull
            ? t("tripFull")
            : trip.availablePlaces === null
              ? t("unlimited")
              : formatPlaces(trip.availablePlaces, locale)}
        </span>
      </p>
    </>
  );
  const dates = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  });

  return (
    <main className="min-h-screen bg-slate-50">
      <SiteHeader />
      <section className="relative overflow-hidden bg-[#EAF3FF] px-5 pt-28 pb-8 md:pt-32 md:pb-10">
        {trip.destinationImage ? (
          <>
            <Image
              src={trip.destinationImage.url}
              alt={trip.destinationImage.alt}
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/60 to-slate-950/35" />
          </>
        ) : null}
        <div className="relative z-10 mx-auto max-w-5xl">
          <div className="flex items-start justify-between gap-4">
            <span className="mt-2 rounded-full bg-white px-3 py-1 text-sm font-bold text-[#0857C9]">
              {trip.status === "archived"
                ? t("tripClosed")
                : trip.visibility === "public"
                  ? t("public")
                  : t("private")}
            </span>
            <ShareTripButton
              slug={trip.slug}
              title={t("tripTo", { destination: trip.destination })}
              label={t("shareTrip")}
              copiedLabel={t("linkCopied")}
              manualCopyLabel={t("copyThisLink")}
            />
          </div>
          {isPublishedNow ? (
            <TripPublishedNotice slug={trip.slug} text={t("tripPublished")} />
          ) : null}
          <h1
            className={`mt-4 text-3xl font-extrabold tracking-tight md:text-4xl ${
              trip.destinationImage ? "text-white" : "text-slate-950"
            }`}
          >
            {t("tripTo", { destination: trip.destination })}
          </h1>
          <p
            className={`mt-2 text-lg font-semibold ${
              trip.destinationImage ? "text-white/90" : "text-slate-700"
            }`}
          >
            {trip.origin} → {trip.destination}
          </p>
          <p
            className={`mt-1 ${
              trip.destinationImage ? "text-white/80" : "text-slate-600"
            }`}
          >
            {dates.format(new Date(`${trip.departureDate}T00:00:00Z`))} –{" "}
            {dates.format(new Date(`${trip.returnDate}T00:00:00Z`))}
          </p>
          {trip.destinationImage ? (
            <div className="mt-3 flex justify-end gap-1 text-[10px] text-white/80">
              <a
                href={trip.destinationImage.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="max-w-48 truncate rounded bg-black/40 px-2 py-1 hover:text-white"
                title={`${trip.destinationImage.author} · ${trip.destinationImage.license}`}
              >
                {t("photoBy", { author: trip.destinationImage.author })}
              </a>
              {trip.destinationImage.licenseUrl ? (
                <a
                  href={trip.destinationImage.licenseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded bg-black/40 px-2 py-1 hover:text-white"
                >
                  {trip.destinationImage.license}
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-6 px-5 py-10 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          {trip.canViewPrivateContent ? (
            <article className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-extrabold text-slate-950">
                {t("description")}
              </h2>
              <p className="mt-3 leading-7 whitespace-pre-wrap text-slate-600">
                {trip.description || t("createTripDescription")}
              </p>
            </article>
          ) : (
            <article className="rounded-3xl border border-blue-200 bg-blue-50 p-6 font-semibold text-blue-900">
              {t("privateContentPending")}
            </article>
          )}
          {trip.canViewPrivateContent && trip.participants.length ? (
            <article className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-extrabold text-slate-950">
                {t("participants")} ({trip.participants.length})
              </h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {trip.participants.map((participant) => (
                  <Link
                    key={participant.userId}
                    href={`/viajeros/${participant.username}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <UserAvatar
                      image={participant.image}
                      name={participant.name}
                      username={participant.username}
                      size="sm"
                    />
                    <div>
                      <p className="font-bold text-slate-900">
                        {participant.name ?? `@${participant.username}`}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {participant.role === "owner"
                          ? t("owner")
                          : t("participant")}
                      </p>
                    </div>
                    <ChevronRightIcon className="ml-auto size-5 shrink-0 text-slate-500" />
                  </Link>
                ))}
              </div>
            </article>
          ) : null}
          {trip.canViewPrivateContent && trip.links.length ? (
            <article className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-extrabold text-slate-950">
                {t("bookingLinks")}
              </h2>
              <p className="mt-2 text-sm leading-5 text-slate-600">
                {t("affiliateDisclosure")}
              </p>
              <div className="mt-5 space-y-3">
                {trip.links.map((link) => (
                  <a
                    key={link.id}
                    href={`/go/${link.id}`}
                    target="_blank"
                    rel="nofollow sponsored noreferrer"
                    className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-blue-200 px-4 font-bold text-[#0857C9] transition hover:bg-blue-50"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      {link.type === "flight" ? (
                        <PlaneIcon className="size-5 shrink-0" />
                      ) : (
                        <BedIcon className="size-5 shrink-0" />
                      )}
                      <span className="truncate">{link.name}</span>
                    </span>
                    <ExternalLinkIcon className="size-4 shrink-0" />
                  </a>
                ))}
              </div>
            </article>
          ) : null}
        </div>
        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-6">
          {session?.user?.id ? (
            <TripMembership
              slug={trip.slug}
              visibility={trip.visibility}
              tripStatus={trip.status}
              status={trip.viewerMembershipStatus}
              viewerJoinAvailableAt={trip.viewerJoinAvailableAt}
              isFull={trip.isFull}
              returnDateIsPast={trip.returnDateIsPast}
              pendingRequests={trip.pendingRequests}
              locale={locale}
              chatLink={
                hasChatAccess ? (
                  <Link
                    href={`/mensajes/${trip.slug}`}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0B6EFD] px-4 font-bold text-white transition hover:bg-[#0857C9]"
                  >
                    <MessagesIcon className="size-5" />
                    {t("openGroupChat")}
                  </Link>
                ) : null
              }
            >
              {details}
            </TripMembership>
          ) : (
            <>
              <Link
                href={`/acceso?callbackUrl=${encodeURIComponent(`/viajes/${trip.slug}`)}`}
                className="flex min-h-12 items-center justify-center rounded-xl bg-[#0B6EFD] px-4 font-bold text-white transition hover:bg-[#0857C9]"
              >
                {t("navSignIn")}
              </Link>
              <div className="mt-6 border-t border-slate-200 pt-6">
                {details}
              </div>
            </>
          )}
        </aside>
      </section>
    </main>
  );
}
