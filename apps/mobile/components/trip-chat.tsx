import { Feather } from "@expo/vector-icons";
import {
  buildChatTimeline,
  apiErrorCodeFrom,
  apiErrorText,
  CHAT_MESSAGE_MAX_LENGTH,
  formatNewChatMessages,
  formatParticipants,
  getNewChatMessages,
  isIncomingChatMessage,
  mergeChatMessages,
  updateChatNewMessageCount,
  type ChatMessage,
  type ChatMessageLoad,
  type TripDetail,
  type TripChat as TripChatPayload,
} from "@viajeroshub/shared";
import { useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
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

import { ChatTimeline } from "@/components/chat-timeline";
import { EmptyState, ErrorState } from "@/components/content-state";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n-context";
import { startSseReconnect } from "@/lib/sse-reconnect";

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
  // Avoid animating before the system preference is available.
  const reduceMotion = useRef(true);
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessageCount, updateNewMessageCount] = useReducer(
    updateChatNewMessageCount,
    0,
  );
  const messagesRef = useRef<ChatMessage[]>([]);
  const hasLoadedMessages = useRef(false);
  const loadQueue = useRef<Promise<void>>(Promise.resolve());
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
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

  // Latest translator for announcements from the subscription.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const loadMessages = useCallback(
    (source: ChatMessageLoad = "history") => {
      const showLoading = source === "history";
      const request = loadQueue.current.then(async () => {
        if (showLoading) setLoading(true);
        try {
          let loadSource = source;
          const knownMessages = messagesRef.current;
          const after =
            source === "resync" ? undefined : knownMessages.at(-1)?.id;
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
            loadSource = "resync";
          }
          const current = messagesRef.current;
          const next = mergeChatMessages(current, result.messages);
          const newMessages = getNewChatMessages(current, next);
          if (
            loadSource !== "history" &&
            newMessages.some(
              (message) => message.isOwn && message.kind === "message",
            )
          ) {
            forceScroll.current = true;
            nearBottom.current = true;
            updateNewMessageCount({ type: "reachedBottom" });
          } else if (hasLoadedMessages.current) {
            updateNewMessageCount({
              type: loadSource,
              nearBottom: nearBottom.current,
              newMessages,
            });
          }
          if (loadSource === "realtime" && hasLoadedMessages.current) {
            for (const message of newMessages.filter(isIncomingChatMessage)) {
              const { name, username } = message.author;
              const author =
                name ?? (username ? `@${username}` : tRef.current("aTraveler"));
              AccessibilityInfo.announceForAccessibility(
                tRef.current("newMessageFrom", { name: author }),
              );
            }
          }
          hasLoadedMessages.current = true;
          messagesRef.current = next;
          setMessages(next);
          setLoadFailed(false);
        } catch {
          if (showLoading) setLoadFailed(true);
        } finally {
          if (showLoading) setLoading(false);
        }
      });
      loadQueue.current = request.catch(() => undefined);
      return request;
    },
    [getTripChat, slug],
  );

  useEffect(() => {
    let shouldApplyInitialPreference = true;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        shouldApplyInitialPreference = false;
        reduceMotion.current = enabled;
      },
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (shouldApplyInitialPreference) reduceMotion.current = enabled;
      })
      .catch(() => undefined);
    return () => {
      shouldApplyInitialPreference = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    void loadMessages();
    let connected = false;
    const controller = new AbortController();
    const stopReconnect = startSseReconnect({
      connect: (onConnected) =>
        subscribeTripChat(
          slug,
          () => void loadMessages("realtime"),
          controller.signal,
          () => {
            if (connected) void loadMessages("resync");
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
    setActionError(null);
    try {
      await setTripNotificationPreferences(slug, nextMuted);
    } catch (caught) {
      setChatMuted(!nextMuted);
      setActionError(
        apiErrorText(t, apiErrorCodeFrom(caught), t("unexpectedError")),
      );
    } finally {
      setSavingPreference(false);
    }
  }

  async function submit() {
    const nextContent = content.trim();
    if (!nextContent || sending) return;
    setSending(true);
    setActionError(null);
    try {
      const message = await sendTripMessage(slug, nextContent);
      const current = messagesRef.current;
      if (current.some(({ id }) => id === message.id)) {
        // The stream already rendered this message, so its size won't change.
        scrollRef.current?.scrollToEnd({ animated: false });
      } else {
        forceScroll.current = true;
      }
      nearBottom.current = true;
      updateNewMessageCount({ type: "reachedBottom" });
      const next = mergeChatMessages(current, [message]);
      messagesRef.current = next;
      setMessages(next);
      setContent("");
    } catch (caught) {
      setActionError(
        apiErrorText(t, apiErrorCodeFrom(caught), t("unexpectedError")),
      );
    } finally {
      setSending(false);
    }
  }

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const wasNearBottom = nearBottom.current;
    nearBottom.current =
      contentSize.height - layoutMeasurement.height - contentOffset.y <=
      READING_HISTORY_THRESHOLD;
    if (!wasNearBottom && nearBottom.current) {
      updateNewMessageCount({ type: "reachedBottom" });
    }
  }

  function jumpToLatestMessage() {
    scrollRef.current?.scrollToEnd({ animated: false });
    nearBottom.current = true;
    updateNewMessageCount({ type: "reachedBottom" });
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
      scrollRef.current?.scrollToEnd({ animated: !reduceMotion.current });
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

  const newMessagesLabel = formatNewChatMessages(newMessageCount, locale);

  const list = (
    <View className={standalone ? "relative flex-1" : "relative mt-5 flex-1"}>
      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        onScroll={handleScroll}
        scrollEventThrottle={32}
        onContentSizeChange={handleContentSizeChange}
        keyboardShouldPersistTaps="handled"
        className={standalone ? "flex-1" : "flex-1 rounded-2xl bg-slate-50"}
        contentContainerClassName="grow px-4 py-4"
      >
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#0B6EFD" />
          </View>
        ) : messages.length ? (
          <ChatTimeline
            timeline={timeline}
            locale={locale}
            timeFormatter={timeFormatter}
            t={t}
          />
        ) : (
          <View className="flex-1 justify-center">
            {loadFailed ? (
              <ErrorState
                title={t("loadError")}
                retryLabel={t("retry")}
                onRetry={() => {
                  setLoading(true);
                  void loadMessages();
                }}
              />
            ) : (
              <EmptyState title={t("noMessages")} actions={[]} />
            )}
          </View>
        )}
      </ScrollView>
      {newMessageCount > 0 ? (
        <View
          pointerEvents="box-none"
          className="absolute bottom-3 left-3 right-3 items-center"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={newMessagesLabel}
            onPress={jumpToLatestMessage}
            className="min-h-11 flex-row items-center justify-center gap-2 rounded-full bg-brand-600 px-4 py-2 shadow-md active:bg-blue-800"
          >
            <Text className="shrink text-center text-sm font-bold text-white">
              {newMessagesLabel}
            </Text>
            <Feather aria-hidden name="arrow-down" size={16} color="white" />
          </Pressable>
        </View>
      ) : null}
    </View>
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

  const errorText = actionError ? (
    <Text
      accessibilityRole="alert"
      className="mt-3 text-sm font-semibold text-red-700"
    >
      {actionError}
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
        {composer}
        {errorText}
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
        <View
          className="border-t border-slate-200 bg-white px-4 pt-3"
          style={{ paddingBottom: 12 + (keyboardVisible ? 0 : insets.bottom) }}
        >
          {composer}
          {errorText}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
