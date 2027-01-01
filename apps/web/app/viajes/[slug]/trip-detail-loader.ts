import { cache } from "react";

import { getTripDetail } from "@viajeroshub/database";
import type { SupportedLocale } from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";

export const getCachedTripDetail = cache(
  async (slug: string, locale: SupportedLocale, userId?: string) =>
    getTripDetail(getDatabase(), slug, locale, userId),
);
