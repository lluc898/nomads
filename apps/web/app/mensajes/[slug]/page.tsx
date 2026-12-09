import { getTripDetail } from "@viajeroshub/database";
import { translate } from "@viajeroshub/shared";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { ArrowLeftIcon } from "@/components/icons";
import { SiteHeader } from "@/components/site-header";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { ChatMuteToggle, TripChat } from "@/app/viajes/[slug]/trip-chat";

export default async function GroupChatPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [session, locale, { slug }] = await Promise.all([
    getSession(),
    getRequestLocale(),
    params,
  ]);
  if (!session?.user?.id) redirect("/acceso");
  const trip = await getTripDetail(
    getDatabase(),
    slug,
    locale,
    session.user.id,
  );
  if (!trip) notFound();
  if (
    trip.viewerMembershipStatus !== "owner" &&
    trip.viewerMembershipStatus !== "approved" &&
    trip.viewerMembershipStatus !== "left" &&
    trip.viewerMembershipStatus !== "expired"
  )
    redirect(`/viajes/${slug}`);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const readOnly =
    trip.status === "archived" ||
    trip.returnDateIsPast ||
    trip.viewerMembershipStatus === "left" ||
    trip.viewerMembershipStatus === "expired";
  return (
    <main className="flex h-dvh min-h-[36rem] flex-col bg-slate-50">
      <SiteHeader />
      <header className="shrink-0 px-5 pt-28 pb-4 md:pt-32">
        <div className="mx-auto flex max-w-5xl items-end justify-between gap-4">
          <div className="min-w-0">
            <Link
              href="/mensajes"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-[#0857C9] hover:text-[#0B6EFD]"
            >
              <ArrowLeftIcon className="size-4" /> {t("messages")}
            </Link>
            <h1 className="truncate text-2xl font-extrabold tracking-tight text-slate-950 md:text-3xl">
              {trip.title}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {readOnly ? null : (
              <ChatMuteToggle slug={trip.slug} locale={locale} />
            )}
            <Link
              href={`/viajes/${trip.slug}`}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
            >
              {t("goToTrip")}
            </Link>
          </div>
        </div>
      </header>
      <TripChat
        slug={trip.slug}
        locale={locale}
        readOnly={readOnly}
        tripReturnDateIsPast={trip.returnDateIsPast}
      />
    </main>
  );
}
