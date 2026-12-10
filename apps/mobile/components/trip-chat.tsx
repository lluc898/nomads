import { Feather } from "@expo/vector-icons";
import {
  buildChatTimeline,
  formatSystemMessage,
  CHAT_MESSAGE_MAX_LENGTH,
  formatChatDay,
  formatParticipants,
  mergeChatMessages,
  type ChatMessage,
  type TripDetail,
  type TripChat as TripChatPayload,
} from "@viajeroshub/shared";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";
import { startSseReconnect } from "@/lib/sse-reconnect";
import { isTripUnavailable } from "@/lib/trip-availability";

/** Beyond this distance from the end the user is reading history: don't jump. */
const READING_HISTORY_THRESHOLD = 120;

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
    handleUnauthorized,
    getTripNotificationPreferences,
    setTripNotificationPreferences,
  } = useAuth();
  const { locale, t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const nearBottom = useRef(true);
  const forceScroll = useRef(false);
  const initialScrollDone = useRef(false);
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const loadQueue = useRef<Promise<void>>(Promise.resolve());
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatMuted, setChatMuted] = useState(false);
  const [savingPreference, setSavingPreference] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const readOnly = Boolean(
    trip &&
    (trip.returnDateIsPast ||
      trip.status === "archived" ||
      trip.viewerMembershipStatus === "left" ||
      trip.viewerMembershipStatus === "expired"),
  );
  const timeline = useMemo(() => buildChatTimeline(messages), [messages]);
  const timeFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }),
    [locale],
  );

  // Latest translator for errors set from the long-lived subscription.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const loadMessages = useCallback(
    (quiet = false, full = false) => {
      const request = loadQueue.current.then(async () => {
        try {
          const knownMessages = messagesRef.current;
          const after = !full ? knownMessages.at(-1)?.id : undefined;
          let result: TripChatPayload;
          try {
            result = await getTripChat(slug, after);
            if (after && result.messages.length === 100) {
              result = await getTripChat(slug);
            }
          } catch (caught) {
            const apiError = caught as { status?: number; code?: string };
            if (
              !after ||
              apiError.status !== 400 ||
              apiError.code !== "invalid_cursor"
            )
              throw caught;
            result = await getTripChat(slug);
          }
          const next = mergeChatMessages(messagesRef.current, result.messages);
          messagesRef.current = next;
          setMessages(next);
          setError(null);
        } catch (caught) {
          if (!quiet)
            setError(
              caught instanceof Error
                ? caught.message
                : tRef.current("unexpectedError"),
            );
        } finally {
          if (!quiet) setLoading(false);
        }
      });
      loadQueue.current = request.catch(() => undefined);
      return request;
    },
    [getTripChat, slug],
  );

  useEffect(() => {
    void loadMessages();
    let connected = false;
    const controller = new AbortController();
    const stopReconnect = startSseReconnect({
      connect: (onConnected) =>
        subscribeTripChat(
          slug,
          () => void loadMessages(true),
          controller.signal,
          () => {
            if (connected) void loadMessages(true, true);
            connected = true;
            onConnected();
          },
        ),
      signal: controller.signal,
      onUnauthorized: handleUnauthorized,
    });
    return () => {
      controller.abort();
      stopReconnect();
    };
  }, [getTripChat, handleUnauthorized, loadMessages, slug, subscribeTripChat]);

  useEffect(() => {
    let active = true;
    getTrip(slug, locale)
      .then((result) => {
        if (active) setTrip(result);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [getTrip, locale, slug]);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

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
      setError(caught instanceof Error ? caught.message : t("unexpectedError"));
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
      forceScroll.current = true;
      const next = mergeChatMessages(messagesRef.current, [message]);
      messagesRef.current = next;
      setMessages(next);
      setContent("");
    } catch (caught) {
      setError(
        isTripUnavailable(caught)
          ? t("tripUnavailable")
          : caught instanceof Error
            ? caught.message
            : t("unexpectedError"),
      );
    } finally {
      setSending(false);
    }
  }

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    nearBottom.current =
      contentSize.height - layoutMeasurement.height - contentOffset.y <
      READING_HISTORY_THRESHOLD;
  }

  function handleContentSizeChange() {
    if (loading || !messages.length) return;
    if (!initialScrollDone.current) {
      initialScrollDone.current = true;
      scrollRef.current?.scrollToEnd({ animated: false });
      return;
    }
    if (forceScroll.current || nearBottom.current) {
      forceScroll.current = false;
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }

  const muteButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        chatMuted ? t("unmuteChatNotifications") : t("muteChatNotifications")
      }
      accessibilityState={{ disabled: savingPreference }}
      disabled={savingPreference}
      onPress={() => void toggleChatNotifications()}
      className={`h-11 w-11 items-center justify-center rounded-full ${
        chatMuted ? "bg-slate-100" : "bg-brand-50"
      }`}
    >
      <Feather
        aria-hidden
        name={chatMuted ? "bell-off" : "bell"}
        size={22}
        color={chatMuted ? "#334155" : "#0857C9"}
      />
    </Pressable>
  );

  const canSend = Boolean(content.trim()) && !sending;
  const tripTitle = trip
    ? t("tripTo", { destination: trip.destination })
    : t("chat");

  const list = (
    <ScrollView
      ref={scrollRef}
      nestedScrollEnabled
      onScroll={handleScroll}
      scrollEventThrottle={32}
      onContentSizeChange={handleContentSizeChange}
      keyboardShouldPersistTaps="handled"
      className={standalone ? "flex-1" : "mt-5 flex-1 rounded-2xl bg-slate-50"}
      contentContainerClassName="grow px-4 py-4"
    >
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0B6EFD" />
        </View>
      ) : messages.length ? (
        timeline.map((item) => {
          if (item.type === "day")
            return (
              <View
                key={item.key}
                accessibilityRole="header"
                className="my-3 self-center rounded-full bg-slate-100 px-3 py-1"
              >
                <Text className="text-xs font-semibold text-slate-500">
                  {formatChatDay(item.day, locale)}
                </Text>
              </View>
            );
          const { message, groupedWithPrevious, showTime } = item;
          const time = timeFormatter.format(new Date(message.createdAt));
          if (message.kind === "system")
            return (
              <View
                key={item.key}
                className="mt-3 self-center rounded-full bg-slate-200/70 px-4 py-2"
              >
                <Text className="text-center text-sm font-medium text-slate-600">
                  {formatSystemMessage(
                    t,
                    message.systemAction,
                    message.content,
                    message.content,
                  )}
                </Text>
                {showTime ? (
                  <Text className="mt-1 text-center text-[11px] text-slate-500">
                    {time}
                  </Text>
                ) : null}
              </View>
            );
          const authorName =
            message.author.name ?? `@${message.author.username}`;
          return (
            <View
              key={item.key}
              accessible
              accessibilityLabel={`${message.isOwn ? "" : `${authorName}, `}${message.content}, ${time}`}
              className={`flex-row gap-2 ${groupedWithPrevious ? "mt-1" : "mt-3"} ${
                message.isOwn ? "justify-end" : "justify-start"
              }`}
            >
              {!message.isOwn ? (
                groupedWithPrevious ? (
                  <View className="w-9" />
                ) : (
                  <Avatar
                    size="sm"
                    image={message.author.image}
                    name={message.author.name ?? message.author.username}
                  />
                )
              ) : null}
              <View
                className={`max-w-[78%] rounded-2xl px-4 py-2.5 ${
                  message.isOwn
                    ? `bg-brand-500 ${groupedWithPrevious ? "" : "rounded-tr-sm"}`
                    : `border border-slate-200 bg-white ${groupedWithPrevious ? "" : "rounded-tl-sm"}`
                }`}
              >
                {!message.isOwn && !groupedWithPrevious ? (
                  <Text className="mb-1 text-xs font-bold text-brand-600">
                    {authorName}
                  </Text>
                ) : null}
                <Text
                  className={message.isOwn ? "text-white" : "text-slate-800"}
                >
                  {message.content}
                </Text>
                {showTime ? (
                  <Text
                    className={`mt-1 text-right text-[11px] ${message.isOwn ? "text-blue-100" : "text-slate-500"}`}
                  >
                    {time}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })
      ) : (
        <View className="flex-1 items-center justify-center px-5">
          <Text className="text-center text-sm text-slate-500">
            {t("noMessages")}
          </Text>
        </View>
      )}
    </ScrollView>
  );

  const composer = trip?.returnDateIsPast ? (
    <Text
      className={`rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900 ${standalone ? "" : "mt-4"}`}
    >
      {t("tripEndedNotice")}
    </Text>
  ) : readOnly ? (
    <Text
      className={`rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900 ${standalone ? "" : "mt-4"}`}
    >
      {t("chatReadOnly")}
    </Text>
  ) : (
    <View className={`flex-row items-end gap-2 ${standalone ? "" : "mt-4"}`}>
      <TextInput
        value={content}
        onChangeText={setContent}
        maxLength={CHAT_MESSAGE_MAX_LENGTH}
        multiline
        accessibilityLabel={t("messagePlaceholder")}
        placeholder={t("messagePlaceholder")}
        placeholderTextColor="#94A3B8"
        className="max-h-28 min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("send")}
        accessibilityState={{ disabled: !canSend, busy: sending }}
        disabled={!canSend}
        onPress={submit}
        className={`h-12 w-12 items-center justify-center rounded-full ${
          canSend || sending ? "bg-brand-500" : "bg-slate-200"
        }`}
      >
        {sending ? (
          <ActivityIndicator color="white" />
        ) : (
          <Feather
            aria-hidden
            name="send"
            size={20}
            color={canSend ? "white" : "#94A3B8"}
          />
        )}
      </Pressable>
    </View>
  );

  const errorText = error ? (
    <Text
      accessibilityRole="alert"
      className={`text-sm font-semibold text-red-700 ${standalone ? "px-4 pb-2" : "mt-3"}`}
    >
      {error}
    </Text>
  ) : null;

  if (!standalone)
    return (
      <View
        className="rounded-3xl border border-slate-200 bg-white p-5"
        style={{ height: Math.min(Math.max(height * 0.68, 480), 620) }}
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
          {muteButton}
        </View>
        {list}
        {errorText}
        {composer}
      </View>
    );

  return (
    <View className="flex-1 bg-slate-50">
      <View className="flex-row items-center gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("back")}
          onPress={() => router.back()}
          className="h-11 w-11 items-center justify-center rounded-full bg-slate-100 active:opacity-70"
        >
          <Feather aria-hidden name="chevron-left" size={22} color="#0F172A" />
        </Pressable>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={
            trip?.participants.length
              ? `${tripTitle}, ${formatParticipants(trip.participants.length, locale)}`
              : tripTitle
          }
          accessibilityHint={t("goToTrip")}
          onPress={() => router.push(`/trips/${slug}`)}
          className="min-h-11 min-w-0 flex-1 justify-center rounded-xl px-1 active:opacity-70"
        >
          <Text
            numberOfLines={1}
            className="text-base font-extrabold text-slate-950"
          >
            {tripTitle}
          </Text>
          {trip?.participants.length ? (
            <Text numberOfLines={1} className="text-xs text-slate-500">
              {formatParticipants(trip.participants.length, locale)}
            </Text>
          ) : null}
        </Pressable>
        {muteButton}
      </View>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top}
      >
        {list}
        {errorText}
        <View
          className="border-t border-slate-200 bg-white px-4 pt-3"
          style={{ paddingBottom: 12 + (keyboardVisible ? 0 : insets.bottom) }}
        >
          {composer}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
