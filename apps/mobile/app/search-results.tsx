import { Feather } from "@expo/vector-icons";
import {
  apiErrorCodeFrom,
  apiErrorText,
  getTripFilterChips,
  removeTripFilter,
} from "@viajeroshub/shared";
import type {
  SupportedLocale,
  TripCard as TripCardData,
  TripFilterName,
  TripFilters,
} from "@viajeroshub/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { HomeSearch } from "@/components/home-search";
import { TripCard } from "@/components/trip-card";
import { TripFiltersModal } from "@/components/trip-filters-modal";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n-context";
import {
  appendUniqueTrips,
  beginSearchGeneration,
  canLoadMore,
  runForCurrentGeneration,
} from "@/lib/search-results";
import { parseTripFilterDraft, type TripFilterDraft } from "@/lib/trip-filters";
import {
  parseTripSearch,
  serializeTripSearch,
  type TripSearch,
  type TripSearchSelection,
} from "@/lib/trip-search";

export default function SearchResultsScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { locale, t } = useI18n();
  const [search, setSearch] = useState(() => parseTripSearch(params));
  const [editing, setEditing] = useState(false);
  const listRef = useRef<FlatList<TripCardData>>(null);
  const [applied, setApplied] = useState<{
    draft: TripFilterDraft;
    filters: TripFilters;
  }>({ draft: {}, filters: {} });
  const [filtering, setFiltering] = useState(false);
  // Descarta una página siguiente que llegue después de cambiar la búsqueda.
  const generation = useRef(0);
  const [trips, setTrips] = useState<TripCardData[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const renderTrip = useCallback(
    ({ item }: { item: TripCardData }) => (
      <TripCard trip={item} locale={locale} />
    ),
    [locale],
  );

  useEffect(() => {
    if (!search) return;
    const requested = beginSearchGeneration(
      generation,
      setLoadingMore,
      setLoadMoreError,
      setNextCursor,
    );
    void runForCurrentGeneration({
      getGeneration: () => generation.current,
      onError: (caught: unknown) => {
        setError(apiErrorText(t, apiErrorCodeFrom(caught), t("searchError")));
      },
      onFinally: () => {
        setLoading(false);
        setRefreshing(false);
      },
      onSuccess: (page) => {
        setTrips(page.items);
        setNextCursor(page.nextCursor);
        setTotal(page.total);
      },
      request: () => api.listTrips(tripQuery(search, applied.filters, locale)),
      requestedGeneration: requested,
    });
  }, [applied, locale, reloadKey, search, t]);

  const chips = getTripFilterChips(applied.filters, locale);
  const activeFilters = chips.length;

  const applyFilters = useCallback((next: typeof applied) => {
    setFiltering(false);
    setLoading(true);
    setError(null);
    setApplied({ draft: next.draft, filters: next.filters });
  }, []);

  function removeFilter(name: TripFilterName) {
    const next = parseTripFilterDraft(removeTripFilter(applied.draft, name));
    if (next.success) applyFilters(next);
  }

  function openSearchEditor() {
    setEditing(true);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }

  const retrySearch = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadKey((current) => current + 1);
  }, []);

  const submitEditedSearch = useCallback(
    (nextSearch: TripSearchSelection) => {
      setLoading(true);
      setError(null);
      setSearch({ mode: "search", selection: nextSearch });
      setEditing(false);
      router.setParams({ mode: "search", ...serializeTripSearch(nextSearch) });
    },
    [router],
  );

  const loadMore = useCallback(() => {
    if (!search || !nextCursor) return;
    if (
      !canLoadMore({
        hasSearch: true,
        loading,
        loadingMore,
        nextCursor,
        refreshing,
      })
    ) {
      return;
    }
    setLoadingMore(true);
    setLoadMoreError(null);
    const requested = generation.current;
    void runForCurrentGeneration({
      getGeneration: () => generation.current,
      onError: (caught: unknown) => {
        setLoadMoreError(
          apiErrorText(t, apiErrorCodeFrom(caught), t("searchError")),
        );
      },
      onFinally: () => setLoadingMore(false),
      onSuccess: (page) => {
        setTrips((current) => appendUniqueTrips(current, page.items));
        setNextCursor(page.nextCursor);
      },
      request: () =>
        api.listTrips({
          ...tripQuery(search, applied.filters, locale),
          cursor: nextCursor,
          includeTotal: false,
        }),
      requestedGeneration: requested,
    });
  }, [
    applied.filters,
    locale,
    loading,
    loadingMore,
    nextCursor,
    refreshing,
    search,
    t,
  ]);

  if (!search) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-slate-50 px-6">
        <Text className="text-center text-2xl font-extrabold text-slate-950">
          {t("searchExpired")}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/(tabs)")}
          className="mt-6 min-h-12 items-center justify-center rounded-xl bg-brand-500 px-6"
        >
          <Text className="font-bold text-white">{t("backToSearch")}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const selection = search.mode === "search" ? search.selection : null;
  const emptyTitle = selection ? "noTripsRoute" : "noTripsYet";
  const emptyMessage = selection ? "noTripsHelp" : "noTripsYetHelp";

  const listHeader = (
    <View>
      {editing ? (
        <View className="mb-6">
          <HomeSearch
            initialValue={selection}
            loading={loading}
            onSubmit={submitEditedSearch}
          />
        </View>
      ) : null}

      {!loading && !error ? (
        <View className="mb-4 flex-row items-end justify-between">
          <View>
            <Text className="text-xl font-extrabold text-slate-950">
              {t("availableTrips")}
            </Text>
            {total !== null || selection ? (
              <Text className="mt-1 text-sm text-slate-500">
                {t("resultsFound", { count: total ?? trips.length })}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {loading ? <SearchSkeleton /> : null}

      {error && !loading ? (
        <View className="rounded-2xl border border-red-200 bg-white p-5">
          <Text className="text-lg font-extrabold text-slate-950">
            {t("searchError")}
          </Text>
          <Text className="mt-2 leading-6 text-slate-600">{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={retrySearch}
            className="mt-4 min-h-12 items-center justify-center rounded-xl bg-brand-500 px-5"
          >
            <Text className="font-bold text-white">{t("retry")}</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !error && !trips.length ? (
        <View className="rounded-3xl border border-slate-200 bg-white p-6">
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-brand-50">
            <Feather aria-hidden name="search" size={26} color="#0857C9" />
          </View>
          <Text className="mt-5 text-xl font-extrabold text-slate-950">
            {t(activeFilters ? "noTripsFilters" : emptyTitle)}
          </Text>
          <Text className="mt-2 leading-6 text-slate-600">
            {t(activeFilters ? "noTripsFiltersHelp" : emptyMessage)}
          </Text>
          {activeFilters ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => applyFilters({ draft: {}, filters: {} })}
              className="mt-5 min-h-12 items-center justify-center rounded-xl bg-brand-500 px-5"
            >
              <Text className="font-bold text-white">{t("filterClear")}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={openSearchEditor}
            className="mt-5 min-h-12 items-center justify-center rounded-xl border border-blue-200 bg-brand-50 px-5"
          >
            <Text className="font-bold text-brand-600">
              {t("modifySearch")}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const listFooter = (
    <View>
      {!loading && !refreshing && !error && nextCursor ? (
        <Pressable
          accessibilityRole="button"
          disabled={loadingMore}
          onPress={loadMore}
          className="min-h-12 items-center justify-center rounded-full border border-blue-200 bg-white px-6 active:bg-brand-50 disabled:opacity-60"
        >
          <Text className="font-bold text-brand-600">
            {loadingMore ? `${t("loadMoreTrips")}…` : t("loadMoreTrips")}
          </Text>
        </Pressable>
      ) : null}
      {loadMoreError ? (
        <Text className="mt-3 text-center text-sm font-semibold text-red-700">
          {loadMoreError}
        </Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <View className="border-b border-slate-200 bg-white px-5 pb-4 pt-2">
        <View className="flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("back")}
            onPress={() => router.back()}
            className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-slate-100 active:bg-slate-200"
          >
            <Feather
              aria-hidden
              name="chevron-left"
              size={22}
              color="#0F172A"
            />
          </Pressable>
          <View className="flex-1">
            <Text className="text-xs font-bold uppercase tracking-widest text-brand-600">
              {t("searchResults")}
            </Text>
            <Text className="mt-0.5 text-2xl font-extrabold text-slate-950">
              {t("yourTripOptions")}
            </Text>
          </View>
        </View>

        <View className="mt-4 rounded-2xl border border-blue-100 bg-brand-50 p-4">
          <View className="flex-row items-start justify-between">
            <View className="min-w-0 flex-1 pr-3">
              <Text
                className="text-lg font-extrabold text-slate-950"
                numberOfLines={1}
              >
                {selection
                  ? `${selection.origin.name} → ${selection.destination.name}`
                  : t("allTrips")}
              </Text>
              {selection ? (
                <Text className="mt-1 text-sm font-semibold text-slate-600">
                  {formatDates(selection, locale)}
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={editing ? () => setEditing(false) : openSearchEditor}
              className="min-h-11 items-center justify-center rounded-xl bg-white px-4 shadow-sm active:bg-slate-100"
            >
              <Text className="font-bold text-brand-600">
                {editing ? t("close") : t("modifySearch")}
              </Text>
            </Pressable>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            activeFilters
              ? `${t("filters")}, ${t("filtersActive", { count: activeFilters })}`
              : t("filters")
          }
          onPress={() => setFiltering(true)}
          className="mt-3 min-h-11 flex-row items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white px-4 active:bg-brand-50"
        >
          <Feather aria-hidden name="sliders" size={18} color="#0857C9" />
          <Text className="font-bold text-brand-600">{t("filters")}</Text>
          {activeFilters ? (
            <View className="min-w-6 items-center rounded-full bg-brand-500 px-2 py-0.5">
              <Text className="text-xs font-bold text-white">
                {activeFilters}
              </Text>
            </View>
          ) : null}
        </Pressable>
        {activeFilters > 0 ? (
          <ScrollView
            horizontal
            className="mt-2"
            contentContainerClassName="items-center gap-2"
            keyboardShouldPersistTaps="handled"
          >
            {chips.map(({ name, label }) => (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={t("filterRemove", { name: label })}
                onPress={() => removeFilter(name)}
                className="min-h-11 min-w-11 flex-row items-center gap-2 rounded-full border border-blue-200 bg-white px-3 active:bg-brand-50"
              >
                <Text className="text-sm font-semibold text-brand-600">
                  {label}
                </Text>
                <Feather aria-hidden name="x" size={16} color="#0857C9" />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
      {filtering ? (
        <TripFiltersModal
          applied={applied.draft}
          onApply={applyFilters}
          onClose={() => setFiltering(false)}
        />
      ) : null}

      <FlatList
        ref={listRef}
        data={!loading && !error ? trips : []}
        keyExtractor={(trip) => trip.id}
        renderItem={renderTrip}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        initialNumToRender={6}
        windowSize={7}
        contentContainerClassName="px-5 pb-10 pt-5"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor="#0B6EFD"
            onRefresh={() => {
              setRefreshing(true);
              setError(null);
              setReloadKey((current) => current + 1);
            }}
          />
        }
      />
    </SafeAreaView>
  );
}

function tripQuery(
  search: TripSearch,
  filters: TripFilters,
  locale: SupportedLocale,
) {
  const query = { ...filters, locale, limit: 10 };
  if (search.mode === "explore") return query;

  const { origin, destination, dates } = search.selection;
  return {
    ...query,
    origin: origin.id,
    destination: destination.id,
    ...(dates.dateMode === "exact"
      ? {
          departureDate: dates.departureDate,
          returnDate: dates.returnDate,
        }
      : { flexibleMonth: dates.flexibleMonth }),
  };
}

function formatDates(search: TripSearchSelection, locale: string) {
  if (search.dates.dateMode === "flexible") {
    const [year, month] = search.dates.flexibleMonth.split("-").map(Number) as [
      number,
      number,
    ];
    return new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
    }).format(new Date(year, month - 1, 1));
  }
  return `${formatDate(search.dates.departureDate, locale)} – ${formatDate(
    search.dates.returnDate,
    locale,
  )}`;
}

function formatDate(value: string, locale: string) {
  const [year, month, day] = value.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function SearchSkeleton() {
  return (
    <View className="gap-4">
      {[0, 1, 2].map((item) => (
        <View
          key={item}
          className="h-64 rounded-2xl border border-slate-200 bg-slate-200"
        />
      ))}
    </View>
  );
}
