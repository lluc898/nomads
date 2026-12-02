import { Feather } from "@expo/vector-icons";
import type { ChatMessage } from "@viajeroshub/shared";
import { CHAT_MESSAGE_MAX_LENGTH } from "@viajeroshub/shared";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { useAuth } from "@/lib/auth-context";
import { absoluteMediaUrl } from "@/lib/config";
import { useI18n } from "@/lib/i18n-context";

export function TripChat({
  slug,
  standalone = false,
}: {
  slug: string;
  standalone?: boolean;
}) {
  const {
    getTripChat,
    getTrip,
    sendTripMessage,
    subscribeTripChat,
    getTripNotificationPreferences,
    setTripNotificationPreferences,
  } = useAuth();
  const { locale, t } = useI18n();
  const { height } = useWindowDimensions();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatMuted, setChatMuted] = useState(false);
  const [savingPreference, setSavingPreference] = useState(false);
  const [readOnly, setReadOnly] = useState(false);

  const loadMessages = useCallback(
    async (quiet = false) => {
      try {
        const result = await getTripChat(slug);
        setMessages(result.messages);
        setError(null);
      } catch (caught) {
        if (!quiet)
          setError(caught instanceof Error ? caught.message : "Error");
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [getTripChat, slug],
  );

  useEffect(() => {
    let active = true;
    getTrip(slug)
      .then((trip) => {
        if (active)
          setReadOnly(
            trip.status === "archived" ||
              trip.viewerMembershipStatus === "left" ||
              trip.viewerMembershipStatus === "expired",
          );
      })
      .catch(() => undefined);
    getTripChat(slug)
      .then((result) => {
        if (!active) return;
        setMessages(result.messages);
        setError(null);
      })
      .catch((caught) => {
        if (active)
          setError(caught instanceof Error ? caught.message : "Error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const controller = new AbortController();
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    const connect = () => {
      void subscribeTripChat(
        slug,
        () => void loadMessages(true),
        controller.signal,
      ).catch(() => {
        if (!controller.signal.aborted) reconnect = setTimeout(connect, 3_000);
      });
    };
    connect();
    return () => {
      active = false;
      controller.abort();
      if (reconnect) clearTimeout(reconnect);
    };
  }, [getTrip, getTripChat, loadMessages, slug, subscribeTripChat]);

  useEffect(() => {
    getTripNotificationPreferences(slug)
      .then((preference) => setChatMuted(preference.chatMuted))
      .catch(() => undefined);
  }, [getTripNotificationPreferences, slug]);

  async function toggleChatNotifications() {
    if (savingPreference) return;
    const nextMuted = !chatMuted;
    setSavingPreference(true);
    setChatMuted(nextMuted);
    try {
      await setTripNotificationPreferences(slug, nextMuted);
    } catch (caught) {
      setChatMuted(!nextMuted);
      setError(caught instanceof Error ? caught.message : "Error");
    } finally {
      setSavingPreference(false);
    }
  }

  async function submit() {
    const nextContent = content.trim();
    if (!nextContent || sending) return;
    setSending(true);
    setError(null);
    try {
      const message = await sendTripMessage(slug, nextContent);
      setMessages((current) => [...current, message]);
      setContent("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Error");
    } finally {
      setSending(false);
    }
  }

  return (
    <View
      className={
        standalone
          ? "flex-1 bg-white p-5"
          : "rounded-3xl border border-slate-200 bg-white p-5"
      }
      style={
        standalone
          ? undefined
          : { height: Math.min(Math.max(height * 0.68, 480), 620) }
      }
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text className="text-2xl font-extrabold text-slate-950">
            {t("chat")}
          </Text>
          <Text className="mt-1 text-sm text-slate-500">
            {t("chatSubtitle")}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            chatMuted
              ? t("unmuteChatNotifications")
              : t("muteChatNotifications")
          }
          disabled={savingPreference}
          onPress={() => void toggleChatNotifications()}
          className={`h-11 w-11 items-center justify-center rounded-full ${
            chatMuted ? "bg-slate-200" : "bg-brand-50"
          }`}
        >
          <Feather
            aria-hidden
            name={chatMuted ? "bell-off" : "bell"}
            size={22}
            color={chatMuted ? "#334155" : "#0857C9"}
          />
        </Pressable>
      </View>
      <ScrollView
        nestedScrollEnabled
        className="mt-5 flex-1 rounded-2xl bg-slate-50"
        contentContainerClassName="gap-4 p-4 grow"
      >
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#0B6EFD" />
          </View>
        ) : messages.length ? (
          messages.map((message) =>
            message.kind === "system" ? (
              <View
                key={message.id}
                className="self-center rounded-full bg-slate-200/70 px-4 py-2"
              >
                <Text className="text-center text-sm font-medium text-slate-600">
                  {message.content}
                </Text>
                <Text className="mt-1 text-center text-[11px] text-slate-500">
                  {new Intl.DateTimeFormat(locale, {
                    hour: "2-digit",
                    minute: "2-digit",
                  }).format(new Date(message.createdAt))}
                </Text>
              </View>
            ) : (
              <View
                key={message.id}
                className={`flex-row gap-2 ${message.isOwn ? "justify-end" : "justify-start"}`}
              >
                {!message.isOwn ? (
                  absoluteMediaUrl(message.author.image) ? (
                    <Image
                      source={{ uri: absoluteMediaUrl(message.author.image)! }}
                      className="h-9 w-9 rounded-full bg-slate-200"
                    />
                  ) : (
                    <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-50">
                      <Text className="text-xs font-bold text-brand-600">
                        {(message.author.name ??
                          message.author.username ??
                          "V")[0]?.toUpperCase()}
                      </Text>
                    </View>
                  )
                ) : null}
                <View
                  className={`max-w-[78%] rounded-2xl px-4 py-3 ${
                    message.isOwn
                      ? "rounded-tr-sm bg-brand-500"
                      : "rounded-tl-sm border border-slate-200 bg-white"
                  }`}
                >
                  {!message.isOwn ? (
                    <Text className="mb-1 text-xs font-bold text-brand-600">
                      {message.author.name ?? `@${message.author.username}`}
                    </Text>
                  ) : null}
                  <Text
                    className={message.isOwn ? "text-white" : "text-slate-800"}
                  >
                    {message.content}
                  </Text>
                  <Text
                    className={`mt-1 text-right text-[11px] ${message.isOwn ? "text-blue-100" : "text-slate-400"}`}
                  >
                    {new Intl.DateTimeFormat(locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(message.createdAt))}
                  </Text>
                </View>
              </View>
            ),
          )
        ) : (
          <View className="flex-1 items-center justify-center px-5">
            <Text className="text-center text-sm text-slate-500">
              {t("noMessages")}
            </Text>
          </View>
        )}
      </ScrollView>
      {error ? (
        <Text className="mt-3 text-sm font-semibold text-red-700">{error}</Text>
      ) : null}
      {readOnly ? (
        <Text className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          {t("chatReadOnly")}
        </Text>
      ) : (
        <View className="mt-4 flex-row items-end gap-2">
          <TextInput
            value={content}
            onChangeText={setContent}
            maxLength={CHAT_MESSAGE_MAX_LENGTH}
            multiline
            placeholder={t("messagePlaceholder")}
            className="max-h-28 min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("send")}
            disabled={!content.trim() || sending}
            onPress={submit}
            className="h-12 w-12 items-center justify-center rounded-full bg-brand-500 disabled:opacity-50"
          >
            <Feather aria-hidden name="send" size={20} color="white" />
          </Pressable>
        </View>
      )}
    </View>
  );
}
