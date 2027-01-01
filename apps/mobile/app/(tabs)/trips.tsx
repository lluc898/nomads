import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { TripCard } from "@/components/trip-card";
import {
  CardListSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/content-state";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";
import { useTabBarInset } from "@/lib/tab-bar-inset";
import { useFocusList } from "@/lib/use-focus-list";

export default function TripsScreen() {
  const tabBarInset = useTabBarInset();
  const router = useRouter();
  const { listMyTrips } = useAuth();
  const { locale, t } = useI18n();
  const [refreshing, setRefreshing] = useState(false);
  const refreshPending = useRef(false);
  const {
    items: trips,
    failed,
    loading,
    reload,
  } = useFocusList(
    useCallback(() => listMyTrips(locale), [listMyTrips, locale]),
  );

  async function handleRefresh() {
    if (loading || refreshPending.current) return;
    refreshPending.current = true;
    setRefreshing(true);
    try {
      await reload();
    } finally {
      refreshPending.current = false;
      setRefreshing(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <ScrollView
        contentContainerClassName="px-5 pb-10 pt-3"
        contentContainerStyle={{ paddingBottom: tabBarInset }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor="#0B6EFD"
            colors={["#0B6EFD"]}
            onRefresh={handleRefresh}
          />
        }
      >
        <Text className="text-3xl font-extrabold tracking-tight text-slate-950">
          {t("myTrips")}
        </Text>
        <Text className="mt-2 leading-6 text-slate-600">
          {t("myTripsDescription")}
        </Text>
        {loading ? (
          <View className="mt-6">
            <CardListSkeleton count={2} />
          </View>
        ) : null}
        {failed ? (
          <View className="mt-6">
            <ErrorState
              title={t("loadError")}
              retryLabel={t("retry")}
              onRetry={() => void reload()}
            />
          </View>
        ) : null}
        {!failed && trips?.length === 0 ? (
          <View className="mt-8">
            <EmptyState
              title={t("myTrips")}
              message={t("createTripDescription")}
              actions={[
                {
                  label: t("navCreate"),
                  onPress: () => router.push("/(tabs)/create"),
                },
                {
                  label: t("navExplore"),
                  onPress: () => router.push("/(tabs)"),
                },
              ]}
            />
          </View>
        ) : null}
        <View className="mt-6">
          {trips?.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              locale={locale}
              showViewerRole
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
