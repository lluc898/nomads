import Link from "next/link";
import { findTripCards } from "@viajeroshub/database";
import { translate } from "@viajeroshub/shared";

import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { LinkPendingIndicator } from "@/components/pending-indicator";
import { SiteHeader } from "@/components/site-header";
import { TripCard } from "@/components/trip-card";
import { requireCompleteProfilePage } from "@/lib/auth/guards";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { getDatabase } from "@/lib/database";

export default async function MyTripsPage() {
  const { user } = await requireCompleteProfilePage("/mis-viajes");
  const locale = await getRequestLocale();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const trips = await findTripCards(getDatabase(), {
    userId: user.id,
    locale,
    includeInactive: true,
  });

  return (
    <main className="min-h-screen bg-slate-50">
      <SiteHeader />
      <PageContainer width="wide">
        <PageHeader eyebrow={t("yourAccount")} title={t("myTrips")} />
        {trips.length ? (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                locale={locale}
                showViewerRole
              />
            ))}
          </div>
        ) : (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <h2 className="text-xl font-bold text-slate-900">{t("myTrips")}</h2>
            <p className="mx-auto mt-2 max-w-md leading-6 text-slate-600">
              {t("myTripsDescription")}
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/crear"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0B6EFD] px-5 font-bold text-white transition hover:bg-[#0857C9]"
              >
                {t("createTrip")}
              </Link>
              <Link
                href="/buscar"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {t("navExplore")}
                <LinkPendingIndicator />
              </Link>
            </div>
          </div>
        )}
      </PageContainer>
    </main>
  );
}
