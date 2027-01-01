import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import {
  apiErrorCodeFrom,
  apiErrorText,
  formatLocalDateTime,
  formatPlaces,
  formatPrice,
  type TripDetail,
} from "@viajeroshub/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import {
  DetailSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/content-state";
import { useAuth } from "@/lib/auth-context";
import { getHttpStatus } from "@/lib/auth-session";
import { WEB_URL } from "@/lib/config";
import { useI18n } from "@/lib/i18n-context";
import { canShowTripJoinAction } from "@/lib/trip-availability";

function isTripNotFound(error: unknown) {
  return (
    getHttpStatus(error) === 404 || apiErrorCodeFrom(error) === "trip_not_found"
  );
}

export default function TripDetailScreen() {
  const { slug, published } = useLocalSearchParams<{
    slug: string;
    published?: string;
  }>();
  const router = useRouter();
  const { getTrip, joinTrip, reviewTripJoinRequest, archiveTrip, leaveTrip } =
    useAuth();
  const { locale, t } = useI18n();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [loadError, setLoadError] = useState<"missing" | "failed" | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(() =>
    published === "1" ? { kind: "success", text: t("tripPublished") } : null,
  );
  const operationPending = useRef(false);
  const busy = actionPending || refreshing;

  useEffect(() => {
    if (notice && Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibilityWithOptions(notice.text, {
        queue: true,
      });
    }
  }, [notice]);

  const loadTrip = useCallback(
    () => getTrip(slug, locale),
    [getTrip, locale, slug],
  );

  const showMissingTrip = useCallback(() => {
    setTrip(null);
    setLoadError("missing");
  }, []);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    loadTrip()
      .then((result) => {
        if (!active) return;
        setTrip(result);
        setLoadError(null);
      })
      .catch((caught) => {
        if (!active) return;
        if (isTripNotFound(caught)) {
          showMissingTrip();
          return;
        }
        console.warn("Trip detail load failed", caught);
        setLoadError("failed");
      });
    return () => {
      active = false;
    };
  }, [loadTrip, showMissingTrip, slug]);

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  });

  async function retryTrip() {
    if (!slug || operationPending.current) return;
    operationPending.current = true;
    setLoadError(null);
    try {
      setTrip(await loadTrip());
    } catch (caught) {
      if (isTripNotFound(caught)) {
        showMissingTrip();
        return;
      }
      console.warn("Trip detail load failed", caught);
      setTrip(null);
      setLoadError("failed");
    } finally {
      operationPending.current = false;
    }
  }

  async function handleRefresh() {
    if (!slug || operationPending.current) return;
    operationPending.current = true;
    const message = t("tripRefreshError");
    setRefreshing(true);
    try {
      setTrip(await loadTrip());
      setNotice((current) =>
        current?.kind === "error" && current.text === message ? null : current,
      );
    } catch (caught) {
      if (isTripNotFound(caught)) showMissingTrip();
      else setNotice({ kind: "error", text: message });
    } finally {
      operationPending.current = false;
      setRefreshing(false);
    }
  }

  async function runTripAction(action: (slug: string) => Promise<string>) {
    if (!slug || operationPending.current) return;
    operationPending.current = true;
    setActionPending(true);
    setNotice(null);
    try {
      try {
        const text = await action(slug);
        setNotice({ kind: "success", text });
      } catch (caught) {
        setNotice({
          kind: "error",
          text: apiErrorText(t, apiErrorCodeFrom(caught), t("unexpectedError")),
        });
        return;
      }

      try {
        setTrip(await loadTrip());
      } catch (caught) {
        if (isTripNotFound(caught)) showMissingTrip();
        else console.warn("Trip detail refresh failed", caught);
      }
    } finally {
      operationPending.current = false;
      setActionPending(false);
    }
  }

  function handleJoin() {
    return runTripAction(async (slug) => {
      const result = await joinTrip(slug);
      return result.status === "pending"
        ? t("requestSent")
        : t("joinedSuccess");
    });
  }

  function handleReview(requestId: string, action: "accept" | "reject") {
    return runTripAction(async (slug) => {
      const { status } = await reviewTripJoinRequest(slug, requestId, action);
      return t(
        status === "approved" ? "requestAccepted" : "requestRejectedSuccess",
      );
    });
  }

  function handleArchiveTrip() {
    Alert.alert(t("closeTrip"), t("closeTripConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("closeTrip"),
        style: "destructive",
        onPress: () => void runArchiveTrip(),
      },
    ]);
  }

  function runArchiveTrip() {
    return runTripAction(async (slug) => {
      await archiveTrip(slug);
      return t("closeTripSuccess");
    });
  }

  function handleLeaveTrip() {
    Alert.alert(t("leaveTrip"), t("leaveTripConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("leaveTrip"),
        style: "destructive",
        onPress: () => void runLeaveTrip(),
      },
    ]);
  }

  function runLeaveTrip() {
    return runTripAction(async (slug) => {
      await leaveTrip(slug);
      return t("leaveTripSuccess");
    });
  }

  const activeMember =
    trip?.status === "published" &&
    (trip.viewerMembershipStatus === "owner" ||
      trip.viewerMembershipStatus === "approved");
  const hasChatAccess =
    trip?.viewerMembershipStatus === "owner" ||
    trip?.viewerMembershipStatus === "approved" ||
    trip?.viewerMembershipStatus === "left" ||
    trip?.viewerMembershipStatus === "expired";

  function handleBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }

  async function handleShare() {
    if (!trip) return;
    const title = t("tripTo", { destination: trip.destination });
    const url = `${WEB_URL}/viajes/${trip.slug}`;
    try {
      await Share.share({ title, message: `${title}\n${url}`, url });
    } catch {
      Alert.alert(t("shareTripError"), undefined, [{ text: t("close") }]);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top", "bottom"]}>
      <View className="flex-row items-center border-b border-slate-200 bg-white px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("back")}
          onPress={handleBack}
          className="h-11 w-11 items-center justify-center rounded-full bg-slate-100 active:opacity-70"
        >
          <Feather aria-hidden name="chevron-left" size={22} color="#0F172A" />
        </Pressable>
        <Text className="ml-3 text-lg font-extrabold text-slate-950">
          {t("tripDetails")}
        </Text>
        {loadError !== "missing" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("shareTrip")}
            onPress={handleShare}
            className="ml-auto h-11 w-11 items-center justify-center rounded-full bg-brand-50 active:opacity-70"
          >
            <Feather aria-hidden name="share" size={22} color="#0857C9" />
          </Pressable>
        ) : null}
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {!trip && !loadError ? <DetailSkeleton /> : null}

        {loadError === "missing" ? (
          <View className="flex-1 justify-center px-5">
            <EmptyState
              title={t("tripNotFound")}
              actions={[
                {
                  label: t("explore"),
                  onPress: () => router.replace("/(tabs)"),
                },
                { label: t("back"), onPress: handleBack },
              ]}
            />
          </View>
        ) : null}

        {loadError === "failed" ? (
          <View className="flex-1 justify-center px-5">
            <ErrorState
              title={t("loadError")}
              retryLabel={t("retry")}
              onRetry={retryTrip}
            />
          </View>
        ) : null}

        {trip ? (
          <ScrollView
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="pb-12"
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                tintColor="#0B6EFD"
                colors={["#0B6EFD"]}
                onRefresh={handleRefresh}
              />
            }
          >
            <View
              className={`relative min-h-52 justify-end overflow-hidden px-5 py-6 ${
                trip.destinationImage ? "bg-slate-900" : "bg-brand-50"
              }`}
            >
              {trip.destinationImage ? (
                <>
                  <Image
                    source={{ uri: trip.destinationImage.url }}
                    accessibilityLabel={trip.destinationImage.alt}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                  <View
                    style={StyleSheet.absoluteFill}
                    className="bg-black/50"
                  />
                </>
              ) : null}
              <View className="self-start rounded-full bg-white/95 px-3 py-1">
                <Text className="text-xs font-bold text-brand-600">
                  {trip.status === "archived"
                    ? t("tripClosed")
                    : trip.visibility === "public"
                      ? t("public")
                      : t("private")}
                </Text>
              </View>
              <Text
                className={`mt-4 text-3xl font-extrabold tracking-tight ${
                  trip.destinationImage ? "text-white" : "text-slate-950"
                }`}
              >
                {t("tripTo", { destination: trip.destination })}
              </Text>
              <Text
                className={`mt-2 text-base font-bold ${
                  trip.destinationImage ? "text-white/90" : "text-slate-700"
                }`}
              >
                {t("from")} {trip.origin}
              </Text>
              <Text
                className={`mt-1 leading-6 ${
                  trip.destinationImage ? "text-white/80" : "text-slate-600"
                }`}
              >
                {dateFormatter.format(
                  new Date(`${trip.departureDate}T00:00:00Z`),
                )}
                {" – "}
                {dateFormatter.format(new Date(`${trip.returnDate}T00:00:00Z`))}
              </Text>
            </View>
            {trip.destinationImage ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={t("photoCreditLabel", {
                  author: trip.destinationImage.author,
                  license: trip.destinationImage.license,
                })}
                onPress={() =>
                  void Linking.openURL(trip.destinationImage!.sourceUrl)
                }
                className="min-h-11 justify-center border-b border-slate-200 bg-white px-5 py-1 active:bg-slate-50"
              >
                <Text
                  className="text-xs leading-4 text-slate-500"
                  numberOfLines={2}
                >
                  {t("photoCredit", {
                    author: trip.destinationImage.author,
                    license: trip.destinationImage.license,
                  })}
                </Text>
              </Pressable>
            ) : null}

            <View className="gap-5 px-5 pt-5">
              <View className="rounded-3xl border border-slate-200 bg-white p-5">
                {trip.returnDateIsPast ? (
                  <Text className="mb-4 rounded-xl bg-amber-50 p-4 font-semibold text-amber-900">
                    {t("tripEndedNotice")}
                  </Text>
                ) : null}
                {trip.status === "archived" && !trip.returnDateIsPast ? (
                  <View className="rounded-xl bg-slate-100 p-4">
                    <Text className="font-extrabold text-slate-900">
                      {t("tripClosed")}
                    </Text>
                    <Text className="mt-1 leading-5 text-slate-600">
                      {t("closedTripHelp")}
                    </Text>
                  </View>
                ) : trip.viewerMembershipStatus === "owner" ||
                  trip.viewerMembershipStatus === "approved" ? (
                  <View className="flex-row items-center gap-2">
                    <Feather
                      aria-hidden
                      name="check-circle"
                      size={18}
                      color="#15803D"
                    />
                    <Text className="flex-1 font-bold text-green-700">
                      {t("alreadyMember")}
                    </Text>
                  </View>
                ) : trip.viewerMembershipStatus === "pending" ? (
                  <Text className="font-bold text-amber-700">
                    {t("requestPending")}
                  </Text>
                ) : !canShowTripJoinAction(
                    trip.returnDateIsPast,
                  ) ? null : trip.isFull ? (
                  <Text className="font-bold text-red-700">
                    {t("tripFull")}
                  </Text>
                ) : trip.viewerJoinAvailableAt &&
                  (trip.viewerMembershipStatus === "rejected" ||
                    trip.viewerMembershipStatus === "left") ? (
                  <View>
                    <Text className="font-bold text-amber-700">
                      {t(
                        trip.viewerMembershipStatus === "rejected"
                          ? "requestRejected"
                          : "youLeftTrip",
                      )}
                    </Text>
                    <Text className="mt-1 text-sm text-slate-600">
                      {t("joinAvailableFrom")}{" "}
                      {formatLocalDateTime(trip.viewerJoinAvailableAt, locale)}
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: busy, busy }}
                    disabled={busy}
                    onPress={handleJoin}
                    className="min-h-14 items-center justify-center rounded-xl bg-brand-500 px-5 disabled:opacity-50"
                  >
                    <Text className="font-bold text-white">
                      {trip.visibility === "private"
                        ? t("requestToJoin")
                        : t("joinTrip")}
                    </Text>
                  </Pressable>
                )}
                <Text
                  accessibilityLiveRegion="polite"
                  accessibilityRole={
                    notice?.kind === "error" ? "alert" : undefined
                  }
                  className={
                    notice
                      ? `mt-3 text-sm font-semibold ${notice.kind === "error" ? "text-red-700" : "text-green-700"}`
                      : "h-0"
                  }
                >
                  {notice?.text}
                </Text>
                {hasChatAccess ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push(`/messages/${trip.slug}`)}
                    className={`mt-4 min-h-14 flex-row items-center justify-center gap-3 rounded-xl px-5 ${
                      activeMember
                        ? "bg-brand-500 active:bg-brand-600"
                        : "border border-blue-200 bg-white active:bg-brand-50"
                    }`}
                  >
                    <Feather
                      aria-hidden
                      name="message-circle"
                      size={20}
                      color={activeMember ? "white" : "#0857C9"}
                    />
                    <Text
                      className={`font-extrabold ${activeMember ? "text-white" : "text-brand-600"}`}
                    >
                      {t("openGroupChat")}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {trip.viewerMembershipStatus === "owner" &&
              trip.pendingRequests.length ? (
                <View className="rounded-3xl border border-slate-200 bg-white p-5">
                  <Text className="text-xl font-extrabold text-slate-950">
                    {t("joinRequests")} ({trip.pendingRequests.length})
                  </Text>
                  <View className="mt-4 gap-3">
                    {trip.pendingRequests.map((request) => (
                      <View
                        key={request.id}
                        className="rounded-xl bg-slate-50 p-4"
                      >
                        <Pressable
                          accessibilityRole="link"
                          accessibilityLabel={`${request.name ?? `@${request.username}`}, ${t("joinRequests")}`}
                          accessibilityHint={t("openProfileHint")}
                          disabled={!request.username}
                          onPress={() =>
                            request.username &&
                            router.push(`/travelers/${request.username}`)
                          }
                          className="flex-row items-center gap-3 active:opacity-60"
                        >
                          <Avatar
                            image={request.image}
                            name={request.name ?? request.username}
                          />
                          <View className="flex-1">
                            <Text className="font-bold text-slate-900">
                              {request.name ?? `@${request.username}`}
                            </Text>
                            {request.username ? (
                              <Text className="mt-1 text-sm text-slate-500">
                                @{request.username}
                              </Text>
                            ) : null}
                          </View>
                          <Feather
                            aria-hidden
                            name="chevron-right"
                            size={16}
                            color="#94A3B8"
                          />
                        </Pressable>
                        <View className="mt-3 flex-row gap-2">
                          {!trip.returnDateIsPast ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityState={{
                                disabled: busy || trip.isFull,
                              }}
                              disabled={busy || trip.isFull}
                              onPress={() => handleReview(request.id, "accept")}
                              className="min-h-11 flex-1 items-center justify-center rounded-lg bg-brand-500 disabled:opacity-50"
                            >
                              <Text className="font-bold text-white">
                                {t("accept")}
                              </Text>
                            </Pressable>
                          ) : null}
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ disabled: busy }}
                            disabled={busy}
                            onPress={() => handleReview(request.id, "reject")}
                            className="min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-300 disabled:opacity-50"
                          >
                            <Text className="font-bold text-slate-700">
                              {t("reject")}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {trip.canViewPrivateContent ? (
                <View className="rounded-3xl border border-slate-200 bg-white p-5">
                  <Text className="text-xl font-extrabold text-slate-950">
                    {t("description")}
                  </Text>
                  <Text className="mt-3 text-base leading-7 text-slate-600">
                    {trip.description || t("createTripDescription")}
                  </Text>
                </View>
              ) : (
                <View className="rounded-3xl border border-blue-200 bg-blue-50 p-5">
                  <Text className="font-semibold leading-6 text-blue-900">
                    {t("privateContentPending")}
                  </Text>
                </View>
              )}

              <View className="rounded-3xl border border-slate-200 bg-white p-5">
                {!trip.canViewPrivateContent || !trip.participants.length ? (
                  <Text className="mb-5 text-sm text-slate-500">
                    {t("createdBy", {
                      name:
                        trip.creator?.name ??
                        trip.creator?.username ??
                        "ViajerosHub",
                    })}
                  </Text>
                ) : null}
                <View className="flex-row gap-4">
                  {trip.budget !== null ? (
                    <View className="flex-1">
                      <Text className="text-sm text-slate-500">
                        {t("guidePrice")}
                      </Text>
                      <Text className="mt-1 text-2xl font-extrabold text-slate-950">
                        {formatPrice(trip.budget, trip.currency, locale)}
                      </Text>
                    </View>
                  ) : null}
                  <View className="flex-1">
                    <Text className="text-sm text-slate-500">
                      {t("places")}
                    </Text>
                    <View className="mt-1 flex-row items-center gap-1.5">
                      <Feather
                        aria-hidden
                        name={trip.isFull ? "x-circle" : "users"}
                        size={16}
                        color={trip.isFull ? "#B91C1C" : "#15803D"}
                      />
                      <Text
                        className={`flex-1 font-bold ${trip.isFull ? "text-red-700" : "text-green-700"}`}
                      >
                        {trip.isFull
                          ? t("tripFull")
                          : trip.availablePlaces === null
                            ? t("unlimited")
                            : formatPlaces(trip.availablePlaces, locale)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {trip.canViewPrivateContent && trip.participants.length ? (
                <View className="rounded-3xl border border-slate-200 bg-white p-5">
                  <Text className="text-xl font-extrabold text-slate-950">
                    {t("participants")} ({trip.participants.length})
                  </Text>
                  <View className="mt-4 gap-3">
                    {trip.participants.map((participant) => (
                      <Pressable
                        key={participant.userId}
                        accessibilityRole="link"
                        accessibilityLabel={`${participant.name ?? `@${participant.username}`}, ${participant.role === "owner" ? t("owner") : t("participant")}`}
                        accessibilityHint={t("openProfileHint")}
                        disabled={!participant.username}
                        onPress={() =>
                          participant.username &&
                          router.push(`/travelers/${participant.username}`)
                        }
                        className="flex-row items-center gap-3 rounded-xl border border-slate-200 p-4"
                      >
                        <Avatar
                          image={participant.image}
                          name={participant.name ?? participant.username}
                        />
                        <View className="flex-1">
                          <Text className="font-bold text-slate-900">
                            {participant.name ?? `@${participant.username}`}
                          </Text>
                          <Text className="mt-1 text-sm text-slate-500">
                            {participant.role === "owner"
                              ? t("owner")
                              : t("participant")}
                          </Text>
                        </View>
                        <Feather
                          aria-hidden
                          name="chevron-right"
                          size={16}
                          color="#94A3B8"
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {trip.canViewPrivateContent && trip.links.length ? (
                <View className="rounded-3xl border border-slate-200 bg-white p-5">
                  <Text className="text-xl font-extrabold text-slate-950">
                    {t("bookingLinks")}
                  </Text>
                  <Text className="mt-2 text-sm leading-5 text-slate-500">
                    {t("affiliateDisclosure")}
                  </Text>
                  <View className="mt-4 gap-3">
                    {trip.links.map((link) => (
                      <Pressable
                        key={link.id}
                        accessibilityRole="link"
                        onPress={() =>
                          Linking.openURL(`${WEB_URL}${link.href}`)
                        }
                        className="min-h-14 flex-row items-center justify-between rounded-xl border border-blue-200 px-4 active:bg-blue-50"
                      >
                        <MaterialCommunityIcons
                          aria-hidden
                          name={
                            link.type === "flight" ? "airplane" : "bed-outline"
                          }
                          size={20}
                          color="#0857C9"
                          style={{ marginRight: 12 }}
                        />
                        <Text className="flex-1 font-bold text-brand-600">
                          {link.name}
                        </Text>
                        <Feather
                          aria-hidden
                          name="external-link"
                          size={20}
                          color="#0857C9"
                          style={{ marginLeft: 12 }}
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {trip.status === "published" &&
              (trip.viewerMembershipStatus === "owner" ||
                trip.viewerMembershipStatus === "approved") ? (
                <View className="rounded-3xl border border-slate-200 bg-white px-5 py-4">
                  <Text className="text-sm font-bold text-slate-500">
                    {t("manageParticipation")}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: busy }}
                    disabled={busy}
                    onPress={
                      trip.viewerMembershipStatus === "owner"
                        ? handleArchiveTrip
                        : handleLeaveTrip
                    }
                    className="mt-1 min-h-12 flex-row items-center gap-2 self-start rounded-xl active:opacity-60 disabled:opacity-50"
                  >
                    <Feather
                      aria-hidden
                      name={
                        trip.viewerMembershipStatus === "owner"
                          ? "archive"
                          : "log-out"
                      }
                      size={18}
                      color="#B91C1C"
                    />
                    <Text className="font-bold text-red-700">
                      {trip.viewerMembershipStatus === "owner"
                        ? t("closeTrip")
                        : t("leaveTrip")}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </ScrollView>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
