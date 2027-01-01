import { Feather } from "@expo/vector-icons";
import {
  formatPlaces,
  formatPrice,
  translate,
  tripViewerRoleLabelKey,
  type SupportedLocale,
  type TripCard as TripCardData,
  wikimediaThumbUrl,
} from "@viajeroshub/shared";
import { useRouter } from "expo-router";
import { memo } from "react";
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const tones = {
  sea: "bg-cyan-600",
  sunset: "bg-orange-500",
  forest: "bg-emerald-700",
};

export const TripCard = memo(function TripCard({
  trip,
  locale = "es",
  showViewerRole = false,
}: {
  trip: TripCardData;
  locale?: SupportedLocale;
  showViewerRole?: boolean;
}) {
  const router = useRouter();
  const archived = trip.status === "archived";
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>,
  ) => translate(locale, key, values);
  const viewerRole = showViewerRole ? trip.viewerRole : undefined;
  const roleLabel = viewerRole ? t(tripViewerRoleLabelKey[viewerRole]) : null;
  const tripLabel = t("tripTo", { destination: trip.destination });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={roleLabel ? `${tripLabel}. ${roleLabel}` : tripLabel}
      onPress={() => router.push(`/trips/${trip.slug}`)}
      className="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white active:opacity-90"
    >
      <View className={`h-32 justify-end p-4 ${tones[trip.tone]}`}>
        {trip.destinationImage ? (
          <Image
            source={{ uri: wikimediaThumbUrl(trip.destinationImage.url) }}
            accessibilityLabel={trip.destinationImage.alt}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : null}
        <View
          style={StyleSheet.absoluteFill}
          className={archived ? "bg-black/50" : "bg-black/30"}
        />
        {archived ? (
          <View className="absolute right-4 top-4 flex-row items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1">
            <Feather aria-hidden name="archive" size={12} color="white" />
            <Text className="text-xs font-bold text-white">
              {t("tripClosed")}
            </Text>
          </View>
        ) : (
          <View className="absolute right-4 top-4 rounded-full bg-white/90 px-3 py-1">
            <Text className="text-xs font-bold text-slate-800">
              {trip.visibility === "public" ? t("public") : t("private")}
            </Text>
          </View>
        )}
        <Text className="text-xs font-semibold text-white/80">
          {t("from").toUpperCase()} {trip.origin.toUpperCase()}
        </Text>
        <Text className="mt-1 text-2xl font-bold text-white">
          {trip.destination}
        </Text>
      </View>
      {trip.destinationImage ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t("photoCreditLabel", {
            author: trip.destinationImage.author,
            license: trip.destinationImage.license,
          })}
          onPress={(event) => {
            event.stopPropagation();
            void Linking.openURL(trip.destinationImage!.sourceUrl);
          }}
          className="min-h-11 justify-center border-b border-slate-100 px-4 py-1 active:bg-slate-50"
        >
          <Text className="text-xs leading-4 text-slate-500" numberOfLines={2}>
            {t("photoCredit", {
              author: trip.destinationImage.author,
              license: trip.destinationImage.license,
            })}
          </Text>
        </Pressable>
      ) : null}
      <View className="p-4">
        {roleLabel ? (
          <Text
            className={`mb-2 self-start rounded-full px-2.5 py-1 text-xs font-semibold ${
              viewerRole === "pending"
                ? "bg-amber-100 text-amber-900"
                : "bg-blue-50 text-blue-800"
            }`}
          >
            {roleLabel}
          </Text>
        ) : null}
        <Text className="font-semibold text-slate-700">{trip.dateLabel}</Text>
        {archived ? null : (
          <Text className="mt-2 text-sm text-slate-500">
            {trip.availablePlaces === null
              ? t("unlimited")
              : formatPlaces(trip.availablePlaces, locale)}
          </Text>
        )}
        <View className="mt-4 flex-row items-end justify-between border-t border-slate-100 pt-3">
          <View>
            <Text className="text-xs text-slate-500">{t("guidePrice")}</Text>
            <Text className="text-lg font-extrabold text-slate-950">
              {trip.priceFrom
                ? t("priceFrom", {
                    price: formatPrice(trip.priceFrom, trip.currency, locale),
                  })
                : trip.visibility === "private"
                  ? t("private")
                  : t("undefinedPrice")}
            </Text>
          </View>
          <View
            className={`rounded-xl px-4 py-3 ${archived ? "bg-slate-100" : "bg-brand-50"}`}
          >
            <Text
              className={`font-bold ${archived ? "text-slate-700" : "text-brand-600"}`}
            >
              {t("viewTrip")}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
});
