import { notFound } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { getRequestLocale } from "@/lib/i18n/request-locale";

import { getCachedTripDetail } from "../trip-detail-loader";

export default async function TripDetailLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}>) {
  const [{ slug }, session, locale] = await Promise.all([
    params,
    getSession(),
    getRequestLocale(),
  ]);
  const trip = await getCachedTripDetail(slug, locale, session?.user?.id);
  if (!trip) notFound();
  return children;
}
