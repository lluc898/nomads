import type { TripCard as TripCardData } from "@viajeroshub/shared";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { HomeSearch } from "@/components/home-search";
import {
  CardListSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/content-state";
import { LanguageSelector } from "@/components/language-selector";
import { NotificationBell } from "@/components/notification-bell";
import { TripCard } from "@/components/trip-card";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { loadFeaturedTrips } from "@/lib/featured-trips";
import { useI18n } from "@/lib/i18n-context";
import { useTabBarInset } from "@/lib/tab-bar-inset";
import { useReducedMotion } from "@/lib/use-reduced-motion";

export default function HomeScreen() {
  const tabBarInset = useTabBarInset();
  const router = useRouter();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { width } = useWindowDimensions();
  const { profile } = useAuth();
  const { locale, t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [featuredTrips, setFeaturedTrips] = useState<TripCardData[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tripsError, setTripsError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    void loadFeaturedTrips(api.listTrips, locale, t)
      .then(({ trips, error }) => {
        if (!active) return;
        if (trips !== null) setFeaturedTrips(trips);
        setTripsError(error);
      })
      .finally(() => {
        if (!active) return;
        setLoadingTrips(false);
        setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [locale, reloadKey, t]);

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerClassName="pb-8"
        contentContainerStyle={{ paddingBottom: tabBarInset }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor="#0B6EFD"
            onRefresh={() => {
              setRefreshing(true);
              setReloadKey((current) => current + 1);
            }}
          />
        }
      >
        <View className="bg-brand-50 px-5 pb-8 pt-3">
          <View className="flex-row items-center justify-between">
            <Text
              accessibilityRole="header"
              className="text-xl font-extrabold tracking-tight text-slate-950"
            >
              Viajeros<Text className="text-brand-500">Hub</Text>
            </Text>
            <View className="flex-row items-center gap-2">
              <LanguageSelector />
              <NotificationBell />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("navProfile")}
                onPress={() => router.push("/(tabs)/profile")}
                className="rounded-full active:opacity-70"
              >
                <Avatar solid image={profile?.image} name={profile?.name} />
              </Pressable>
            </View>
          </View>

          <View className="pb-6 pt-6">
            <Text className="text-xs font-bold uppercase tracking-widest text-brand-600">
              {t("homeEyebrow")}
            </Text>
            <Text className="mt-3 text-3xl font-extrabold leading-9 tracking-tight text-slate-950">
              {t("homeTitle")}{" "}
              <Text className="text-brand-500">{t("homeTitleAccent")}</Text>
            </Text>
            <Text className="mt-3 text-base leading-6 text-slate-600">
              {t("homeSubtitle")}
            </Text>
          </View>

          <HomeSearch />
        </View>

        <View className="flex-row items-end gap-3 px-5 pb-5 pt-8">
          <View className="flex-1">
            <Text className="text-xs font-bold uppercase tracking-widest text-brand-600">
              {t("ideas")}
            </Text>
            <Text className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">
              {t("featured")}
            </Text>
          </View>
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              router.push({
                pathname: "/search-results",
                params: { mode: "explore" },
              })
            }
            className="min-h-11 justify-center rounded-lg px-2 active:bg-brand-50"
          >
            <Text className="font-bold text-brand-600">{t("viewAll")}</Text>
          </Pressable>
        </View>

        <View>
          {loadingTrips ? (
            <View className="mx-5">
              <CardListSkeleton count={1} />
            </View>
          ) : null}
          {tripsError && !loadingTrips ? (
            <View className="mx-5">
              <ErrorState
                title={t("searchError")}
                message={t("loadError")}
                retryLabel={t("retry")}
                onRetry={() => {
                  setLoadingTrips(true);
                  setTripsError(null);
                  setReloadKey((current) => current + 1);
                }}
              />
            </View>
          ) : null}
          {!loadingTrips && !tripsError && !featuredTrips.length ? (
            <View className="mx-5">
              <EmptyState
                title={t("noFeaturedTrips")}
                message={t("noFeaturedTripsHelp")}
                actions={[
                  {
                    label: t("navExplore"),
                    onPress: () =>
                      scrollRef.current?.scrollTo({
                        y: 0,
                        animated: !reduceMotion,
                      }),
                  },
                  {
                    label: t("navCreate"),
                    onPress: () => router.push("/(tabs)/create"),
                  },
                ]}
              />
            </View>
          ) : null}
          {!loadingTrips && !tripsError ? (
            <ScrollView
              horizontal
              decelerationRate="fast"
              snapToInterval={Math.max(width - 40, 280) + 16}
              contentContainerClassName="gap-4 px-5"
              showsHorizontalScrollIndicator={false}
            >
              {featuredTrips.map((trip) => (
                <View
                  key={trip.id}
                  style={{ width: Math.max(width - 40, 280) }}
                >
                  <TripCard trip={trip} locale={locale} />
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
