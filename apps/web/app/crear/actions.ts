"use server";

import {
  createPublishedTrip,
  getUserProfileById,
  InvalidTripLocationError,
  TripCreationRateLimitError,
} from "@viajeroshub/database";
import { createTripInputSchema, translate } from "@viajeroshub/shared";

import { requirePageAuth } from "@/lib/auth/guards";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { RATE_LIMITS } from "@/lib/rate-limit";

export type CreateTripActionResult = {
  ok: boolean;
  slug?: string;
  message?: string;
  errors?: Record<string, string[]>;
};

export async function createTripAction(
  value: unknown,
): Promise<CreateTripActionResult> {
  const user = await requirePageAuth();
  const locale = await getRequestLocale();
  const profile = await getUserProfileById(getDatabase(), user.id);
  if (!profile?.username || !profile.image) {
    return { ok: false, message: translate(locale, "tripProfileIncomplete") };
  }
  const parsed = createTripInputSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      message: translate(locale, "publishError"),
      errors: parsed.error.flatten().fieldErrors,
    };
  }
  if (parsed.data.departureDate < new Date().toISOString().slice(0, 10)) {
    return { ok: false, message: translate(locale, "tripDeparturePast") };
  }
  try {
    const trip = await createPublishedTrip(
      getDatabase(),
      user.id,
      parsed.data,
      { maxPerDay: RATE_LIMITS.tripCreation.limit },
    );
    return { ok: true, slug: trip.slug };
  } catch (error) {
    if (error instanceof TripCreationRateLimitError) {
      return {
        ok: false,
        message: translate(locale, "tripCreationRateLimit"),
      };
    }
    if (error instanceof InvalidTripLocationError) {
      return { ok: false, message: translate(locale, "tripLocationInvalid") };
    }
    throw error;
  }
}
