import {
  apiErrorCodeFrom,
  apiErrorText,
  type ApiErrorTranslator,
  type SupportedLocale,
  type TripCardPage,
} from "@viajeroshub/shared";

export async function loadFeaturedTrips(
  listTrips: (options: {
    locale: SupportedLocale;
    limit: number;
  }) => Promise<TripCardPage>,
  locale: SupportedLocale,
  t: ApiErrorTranslator,
) {
  try {
    const { items } = await listTrips({ locale, limit: 3 });
    return { trips: items, error: null };
  } catch (error) {
    return {
      trips: null,
      error: apiErrorText(t, apiErrorCodeFrom(error), t("searchError")),
    };
  }
}
