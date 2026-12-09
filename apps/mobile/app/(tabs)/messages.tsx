import { Feather } from "@expo/vector-icons";
import {
  formatConversationTime,
  formatSystemMessage,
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

import { NotificationBell } from "@/components/notification-bell";
import {
  EmptyState,
  ErrorState,
  RowsSkeleton,
} from "@/components/content-state";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";
import { useTabBarInset } from "@/lib/tab-bar-inset";
import { useFocusList } from "@/lib/use-focus-list";

export default function MessagesScreen() {
  const tabBarInset = useTabBarInset();
  const router = useRouter();
  const { listTripConversations } = useAuth();
  const { locale, t } = useI18n();
  const [refreshing, setRefreshing] = useState(false);
  const {
    items: conversations,
    failed,
    loading,
    reload,
  } = useFocusList(listTripConversations);
  const now = new Date();
  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <View className="flex-row items-center px-5 pb-3 pt-4">
        <View className="flex-1">
          <Text className="text-3xl font-extrabold text-slate-950">
            {t("messages")}
          </Text>
          <Text className="mt-1 text-sm text-slate-500">
            {t("messagesSubtitle")}
          </Text>
        </View>
        <NotificationBell />
      </View>
      {loading ? (
        <View className="px-5 py-4">
          <RowsSkeleton />
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="grow px-5 py-4"
          contentContainerStyle={{ paddingBottom: tabBarInset }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void reload().finally(() => setRefreshing(false));
              }}
            />
          }
        >
          {failed ? (
            <View className={conversations?.length ? "mb-4" : ""}>
              <ErrorState
                title={t("loadError")}
                retryLabel={t("retry")}
                onRetry={() => void reload()}
              />
            </View>
          ) : null}
          {conversations?.length ? (
            <View className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
              {conversations.map((conversation, index) => (
                <Pressable
                  key={conversation.tripSlug}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    conversation.tripTitle,
                    conversation.lastMessage
                      ? conversation.lastMessageKind === "system"
                        ? formatSystemMessage(
                            t,
                            conversation.lastSystemAction,
                            conversation.lastSenderName,
                            conversation.lastMessage,
                          )
                        : `${conversation.lastSenderName ?? t("aTraveler")}: ${conversation.lastMessage}`
                      : t("noMessagesYet"),
                    conversation.lastMessageAt
                      ? formatConversationTime(
                          conversation.lastMessageAt,
                          locale,
                          now,
                        )
                      : null,
                    conversation.unreadCount
                      ? t("unreadCount", { count: conversation.unreadCount })
                      : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  onPress={() =>
                    router.push(`/messages/${conversation.tripSlug}`)
                  }
                  className={`flex-row items-center gap-3 p-4 active:bg-slate-50 ${
                    index < conversations.length - 1
                      ? "border-b border-slate-100"
                      : ""
                  }`}
                >
                  <View className="h-12 w-12 items-center justify-center rounded-2xl bg-brand-50">
                    <Feather
                      aria-hidden
                      name="message-circle"
                      size={22}
                      color="#0857C9"
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text
                      className="font-extrabold text-slate-950"
                      numberOfLines={1}
                    >
                      {conversation.tripTitle}
                    </Text>
                    {conversation.lastMessage ? (
                      <Text
                        className="mt-1 text-sm text-slate-500"
                        numberOfLines={1}
                      >
                        {conversation.lastMessageKind === "system"
                          ? formatSystemMessage(
                              t,
                              conversation.lastSystemAction,
                              conversation.lastSenderName,
                              conversation.lastMessage,
                            )
                          : `${conversation.lastSenderName ?? t("aTraveler")}: ${conversation.lastMessage}`}
                      </Text>
                    ) : (
                      <Text
                        className="mt-1 text-sm italic text-slate-500"
                        numberOfLines={1}
                      >
                        {t("noMessagesYet")}
                      </Text>
                    )}
                  </View>
                  <View className="items-end gap-2">
                    {conversation.lastMessageAt ? (
                      <Text className="text-xs text-slate-500">
                        {formatConversationTime(
                          conversation.lastMessageAt,
                          locale,
                          now,
                        )}
                      </Text>
                    ) : null}
                    {conversation.unreadCount ? (
                      <View className="min-w-6 items-center rounded-full bg-brand-500 px-1.5">
                        <Text className="text-xs font-bold leading-6 text-white">
                          {conversation.unreadCount}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </View>
          ) : !failed ? (
            <EmptyState
              title={t("noConversations")}
              message={t("emptyMessagesHelp")}
              actions={[
                {
                  label: t("navExplore"),
                  onPress: () => router.push("/(tabs)"),
                },
                {
                  label: t("navMyTrips"),
                  onPress: () => router.push("/(tabs)/trips"),
                },
              ]}
            />
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
