import { Feather } from "@expo/vector-icons";
import {
  apiErrorCodeFrom,
  apiErrorText,
  notificationTargetPath,
  notificationText,
} from "@viajeroshub/shared";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { ErrorState, RowsSkeleton } from "@/components/content-state";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";
import { useNotifications } from "@/lib/notifications-context";

type ReviewOutcome =
  | { kind: "success"; action: "accept" | "reject" }
  | { kind: "error"; code: unknown };

const terminalReviewCodes = new Set([
  "request_not_found",
  "trip_owner_required",
]);

const acceptUnavailableReviewCodes = new Set(["trip_unavailable", "trip_full"]);

export default function NotificationsScreen() {
  const router = useRouter();
  const { locale, t } = useI18n();
  const { reviewTripJoinRequest } = useAuth();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
  } = useNotifications();
  const [refreshing, setRefreshing] = useState(false);
  const [reviewOutcomes, setReviewOutcomes] = useState<
    Record<string, ReviewOutcome | undefined>
  >({});
  const [busy, setBusy] = useState<string | null>(null);
  const hasUnread =
    unreadCount > 0 ||
    notifications.some((notification) => !notification.isRead);
  // Device time zone (no timeZone option), as before.
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  async function review(
    notificationId: string,
    slug: string,
    requestId: string,
    action: "accept" | "reject",
  ) {
    if (busy) return;
    setBusy(notificationId);
    setReviewOutcomes((current) => ({
      ...current,
      [notificationId]: undefined,
    }));
    try {
      await reviewTripJoinRequest(slug, requestId, action);
      setReviewOutcomes((current) => ({
        ...current,
        [notificationId]: { kind: "success", action },
      }));
      void markRead(notificationId).catch(() => undefined);
    } catch (caught) {
      setReviewOutcomes((current) => ({
        ...current,
        [notificationId]: {
          kind: "error",
          code: apiErrorCodeFrom(caught),
        },
      }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <View className="flex-row items-center border-b border-slate-200 bg-white px-5 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("back")}
          onPress={() => router.back()}
          className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-slate-100"
        >
          <Feather aria-hidden name="chevron-left" size={22} color="#0F172A" />
        </Pressable>
        <Text className="flex-1 text-2xl font-extrabold text-slate-950">
          {t("notifications")}
        </Text>
        {hasUnread ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void markAllRead()}
            className="min-h-11 justify-center px-2"
          >
            <Text className="text-sm font-bold text-brand-600">
              {t("markAllRead")}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View className="px-5 py-5">
          <RowsSkeleton />
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="px-5 py-5 grow"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor="#0B6EFD"
              onRefresh={() => {
                setRefreshing(true);
                void refresh()
                  .catch(() => undefined)
                  .finally(() => setRefreshing(false));
              }}
            />
          }
        >
          {error ? (
            <ErrorState
              title={t("loadError")}
              retryLabel={t("retry")}
              onRetry={() => void refresh().catch(() => undefined)}
            />
          ) : !notifications.length ? (
            <View className="flex-1 items-center justify-center px-8">
              <View className="h-16 w-16 items-center justify-center rounded-2xl bg-brand-50">
                <Feather aria-hidden name="bell" size={30} color="#0B6EFD" />
              </View>
              <Text className="mt-5 text-center font-semibold text-slate-600">
                {t("noNotifications")}
              </Text>
              <Text className="mt-2 text-center leading-6 text-slate-500">
                {t("emptyNotificationsHelp")}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.back()}
                className="mt-5 min-h-12 items-center justify-center rounded-xl bg-brand-500 px-6"
              >
                <Text className="font-bold text-white">{t("back")}</Text>
              </Pressable>
            </View>
          ) : (
            <View className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
              {notifications.map((notification) => {
                const reviewOutcome = reviewOutcomes[notification.id];
                const reviewErrorCode =
                  reviewOutcome?.kind === "error"
                    ? reviewOutcome.code
                    : undefined;
                const reviewIsTerminal =
                  reviewOutcome?.kind === "error" &&
                  typeof reviewOutcome.code === "string" &&
                  terminalReviewCodes.has(reviewOutcome.code);
                const acceptIsUnavailable =
                  reviewOutcome?.kind === "error" &&
                  typeof reviewOutcome.code === "string" &&
                  acceptUnavailableReviewCodes.has(reviewOutcome.code);
                const text = notificationText(notification, t);
                const date = dateFormatter.format(
                  new Date(notification.createdAt),
                );
                return (
                  <View
                    key={notification.id}
                    className={`flex-row gap-3 border-b border-slate-100 p-4 active:bg-slate-100 ${
                      notification.isRead ? "bg-white" : "bg-brand-50"
                    }`}
                  >
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={
                        notification.actorName ?? t("aTraveler")
                      }
                      accessibilityHint={t("openProfileHint")}
                      disabled={!notification.actorUsername}
                      onPress={() =>
                        notification.actorUsername &&
                        router.push(`/travelers/${notification.actorUsername}`)
                      }
                    >
                      <Avatar
                        image={notification.actorImage}
                        name={notification.actorName}
                      />
                    </Pressable>
                    <View className="min-w-0 flex-1">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          notification.isRead
                            ? `${text}, ${date}`
                            : `${t("unread")}, ${text}, ${date}`
                        }
                        onPress={() => {
                          if (!notification.isRead)
                            void markRead(notification.id);
                          router.push(
                            notificationTargetPath({
                              type: notification.type,
                              tripSlug: notification.tripSlug,
                            }),
                          );
                        }}
                      >
                        <Text
                          className={`leading-5 ${
                            notification.isRead
                              ? "font-medium text-slate-700"
                              : "font-bold text-slate-950"
                          }`}
                        >
                          {text}
                        </Text>
                        <Text className="mt-1 text-xs text-slate-500">
                          {date}
                        </Text>
                      </Pressable>
                      {notification.type === "join_request" &&
                      notification.requestId ? (
                        <>
                          {reviewOutcome?.kind === "success" ? (
                            <Text
                              accessibilityLiveRegion="polite"
                              className="mt-3 font-semibold text-green-700"
                            >
                              {t(
                                reviewOutcome.action === "accept"
                                  ? "requestAccepted"
                                  : "requestRejectedSuccess",
                              )}
                            </Text>
                          ) : null}
                          {reviewOutcome?.kind === "error" ? (
                            <Text
                              accessibilityRole="alert"
                              accessibilityLiveRegion="polite"
                              className="mt-3 font-semibold text-red-700"
                            >
                              {apiErrorText(
                                t,
                                reviewErrorCode,
                                t("unexpectedError"),
                              )}
                            </Text>
                          ) : null}
                          {reviewOutcome?.kind !== "success" &&
                          !reviewIsTerminal ? (
                            <View className="mt-3 flex-row gap-2">
                              {!acceptIsUnavailable ? (
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityState={{
                                    disabled: busy === notification.id,
                                  }}
                                  disabled={busy === notification.id}
                                  onPress={() =>
                                    void review(
                                      notification.id,
                                      notification.tripSlug,
                                      notification.requestId!,
                                      "accept",
                                    )
                                  }
                                  className="min-h-11 flex-1 items-center justify-center rounded-xl bg-brand-500 disabled:opacity-50"
                                >
                                  <Text className="font-bold text-white">
                                    {t("accept")}
                                  </Text>
                                </Pressable>
                              ) : null}
                              <Pressable
                                accessibilityRole="button"
                                accessibilityState={{
                                  disabled: busy === notification.id,
                                }}
                                disabled={busy === notification.id}
                                onPress={() =>
                                  void review(
                                    notification.id,
                                    notification.tripSlug,
                                    notification.requestId!,
                                    "reject",
                                  )
                                }
                                className="min-h-11 flex-1 items-center justify-center rounded-xl border border-slate-300 disabled:opacity-50"
                              >
                                <Text className="font-bold text-slate-700">
                                  {t("reject")}
                                </Text>
                              </Pressable>
                            </View>
                          ) : null}
                        </>
                      ) : null}
                    </View>
                    {!notification.isRead ? (
                      <View
                        aria-hidden
                        className="mt-2 h-2.5 w-2.5 rounded-full bg-brand-500"
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
