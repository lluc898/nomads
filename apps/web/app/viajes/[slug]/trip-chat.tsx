"use client";

import {
  apiErrorCodeFrom,
  apiErrorText,
  buildChatTimeline,
  formatSystemMessage,
  formatNewChatMessages,
  getNewChatMessages,
  CHAT_MESSAGE_MAX_LENGTH,
  mergeChatMessages,
  formatChatDay,
  translate,
  updateChatNewMessageCount,
  type ChatMessage,
  type ChatMessageLoad,
  type SupportedLocale,
} from "@viajeroshub/shared";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";

import { BellIcon, BellOffIcon } from "@/components/icons";
import { UserAvatar } from "@/components/user-avatar";

/** Distancia al final por debajo de la cual se siguen los mensajes nuevos. */
const READING_HISTORY_THRESHOLD = 120;

type MessagesPayload = { messages?: ChatMessage[]; message?: string } | null;

async function fetchMessages(slug: string, after?: string) {
  const search = new URLSearchParams();
  if (after) search.set("after", after);
  const query = search.size ? `?${search}` : "";
  const response = await fetch(`/api/trips/${slug}/messages${query}`, {
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as MessagesPayload;
  if (!response.ok) {
    throw Object.assign(new Error(), {
      status: response.status,
      code: payload && "code" in payload ? payload.code : undefined,
    });
  }
  return payload?.messages ?? [];
}

export function TripChat({
  slug,
  locale,
  readOnly = false,
  tripReturnDateIsPast = false,
}: {
  slug: string;
  locale: SupportedLocale;
  readOnly?: boolean;
  tripReturnDateIsPast?: boolean;
}) {
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>,
  ) => translate(locale, key, values);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const chatMessagesRef = useRef<ChatMessage[]>([]);
  const loadQueue = useRef<Promise<void>>(Promise.resolve());
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [newMessageCount, updateNewMessageCount] = useReducer(
    updateChatNewMessageCount,
    0,
  );
  const messagesRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const forceScroll = useRef(false);
  const lastMessageId = useRef<string | null>(null);

  const loadMessages = useCallback(
    (source: ChatMessageLoad = "history") => {
      const showLoading = source === "history";
      if (showLoading) {
        setLoading(true);
        setLoadFailed(false);
      }
      const request = loadQueue.current.then(async () => {
        try {
          let loadSource = source;
          const knownMessages = chatMessagesRef.current;
          const after =
            source === "resync" ? undefined : knownMessages.at(-1)?.id;
          let incoming: ChatMessage[];
          try {
            incoming = await fetchMessages(slug, after);
            if (after && incoming.length === 100) {
              incoming = await fetchMessages(slug);
            }
          } catch (caught) {
            const apiError = caught as { status?: number; code?: string };
            if (
              !after ||
              apiError.status !== 400 ||
              apiError.code !== "invalid_cursor"
            )
              throw caught;
            incoming = await fetchMessages(slug);
            loadSource = "resync";
          }
          const current = chatMessagesRef.current;
          const next = mergeChatMessages(current, incoming);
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
          } else {
            updateNewMessageCount({
              type: loadSource,
              nearBottom: nearBottom.current,
              newMessages,
            });
          }
          chatMessagesRef.current = next;
          setMessages(next);
          setLoadFailed(false);
          setLoadError(null);
        } catch (caught) {
          if (showLoading) {
            setLoadFailed(true);
            setLoadError(
              apiErrorText(
                locale,
                apiErrorCodeFrom(caught),
                translate(locale, "loadError"),
              ),
            );
          }
        } finally {
          if (showLoading) setLoading(false);
        }
      });
      loadQueue.current = request.catch(() => undefined);
      return request;
    },
    [locale, slug],
  );

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadMessages(), 0);
    const events = new EventSource(`/api/trips/${slug}/messages/stream`);
    const refresh = () => void loadMessages("realtime");
    let opened = false;
    events.onopen = () => {
      if (opened) void loadMessages("resync");
      opened = true;
    };
    events.addEventListener("messages", refresh);
    return () => {
      window.clearTimeout(initialLoad);
      events.removeEventListener("messages", refresh);
      events.onopen = null;
      events.close();
    };
  }, [loadMessages, slug]);

  // Sigue el final solo si ya se estaba al final, en la primera carga o si
  // el último mensaje es propio; así no se salta al leer el historial.
  useLayoutEffect(() => {
    const list = messagesRef.current;
    const last = messages.at(-1);
    if (!list || !last) return;
    const firstLoad = lastMessageId.current === null;
    const lastChanged = last.id !== lastMessageId.current;
    lastMessageId.current = last.id;
    if (
      forceScroll.current ||
      (lastChanged && (firstLoad || nearBottom.current))
    ) {
      list.scrollTop = list.scrollHeight;
      nearBottom.current = true;
      forceScroll.current = false;
    }
    if (lastChanged && !firstLoad && !last.isOwn && last.kind === "message") {
      const name =
        last.author.name ??
        (last.author.username
          ? `@${last.author.username}`
          : translate(locale, "aTraveler"));
      setAnnouncement(translate(locale, "newMessageFrom", { name }));
    }
  }, [messages, locale]);

  function handleScroll() {
    const list = messagesRef.current;
    if (!list) return;
    const wasNearBottom = nearBottom.current;
    nearBottom.current =
      list.scrollHeight - list.scrollTop - list.clientHeight <=
      READING_HISTORY_THRESHOLD;
    if (!wasNearBottom && nearBottom.current) {
      updateNewMessageCount({ type: "reachedBottom" });
    }
  }

  function jumpToLatestMessage() {
    const list = messagesRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
    list.focus({ preventScroll: true });
    nearBottom.current = true;
    updateNewMessageCount({ type: "reachedBottom" });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const nextContent = content.trim();
    if (!nextContent || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const response = await fetch(`/api/trips/${slug}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: nextContent }),
      });
      const payload = (await response.json().catch(() => null)) as
        ChatMessage | { message?: string; code?: string } | null;
      if (!response.ok) {
        throw Object.assign(new Error(), {
          code: payload && "code" in payload ? payload.code : undefined,
        });
      }
      const next = mergeChatMessages(chatMessagesRef.current, [
        payload as ChatMessage,
      ]);
      forceScroll.current = true;
      nearBottom.current = true;
      updateNewMessageCount({ type: "reachedBottom" });
      chatMessagesRef.current = next;
      setMessages(next);
      setContent("");
    } catch (caught) {
      setSendError(
        apiErrorText(locale, apiErrorCodeFrom(caught), t("loadError")),
      );
    } finally {
      setSending(false);
    }
  }

  const timeFormat = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const timeline = buildChatTimeline(messages);

  return (
    <section className="flex min-h-0 flex-1 flex-col px-5 pb-5">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={messagesRef}
            onScroll={handleScroll}
            role="log"
            aria-label={t("chat")}
            aria-busy={loading}
            tabIndex={0}
            className="min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-gutter:stable] overflow-y-auto rounded-2xl bg-slate-50 p-4"
          >
            {loading ? (
              <ChatSkeleton label={t("loadingMessages")} />
            ) : loadFailed && !messages.length ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                <p className="max-w-sm font-semibold text-slate-700">
                  {loadError ?? t("loadError")}
                </p>
                <button
                  type="button"
                  onClick={() => void loadMessages()}
                  className="min-h-11 cursor-pointer rounded-xl bg-[#0B6EFD] px-5 text-sm font-bold text-white transition hover:bg-[#0857C9]"
                >
                  {t("retry")}
                </button>
              </div>
            ) : messages.length ? (
              <ol className="space-y-1">
                {timeline.map((item) => {
                  if (item.type === "day")
                    return (
                      <li key={item.key} className="flex justify-center py-3">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                          {formatChatDay(item.day, locale)}
                        </span>
                      </li>
                    );
                  const { message, groupedWithPrevious, showTime } = item;
                  const time = timeFormat.format(new Date(message.createdAt));
                  if (message.kind === "system")
                    return (
                      <li
                        key={item.key}
                        className="mx-auto w-fit max-w-[85%] rounded-full bg-slate-200/80 px-4 py-2 text-center"
                      >
                        <p className="text-sm font-medium text-slate-700">
                          {formatSystemMessage(
                            t,
                            message.systemAction,
                            message.content,
                            message.content,
                          )}
                        </p>
                        {showTime ? (
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            <time dateTime={message.createdAt}>{time}</time>
                          </p>
                        ) : null}
                      </li>
                    );
                  const authorName =
                    message.author.name ??
                    (message.author.username
                      ? `@${message.author.username}`
                      : t("aTraveler"));
                  return (
                    <li
                      key={item.key}
                      className={`flex gap-3 ${message.isOwn ? "flex-row-reverse" : ""} ${groupedWithPrevious ? "" : "pt-3"}`}
                    >
                      {groupedWithPrevious ? (
                        <span aria-hidden="true" className="w-10 shrink-0" />
                      ) : (
                        <UserAvatar
                          image={message.author.image}
                          name={message.author.name}
                          username={message.author.username}
                          size="sm"
                        />
                      )}
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 ${
                          message.isOwn
                            ? `bg-[#0B6EFD] text-white ${groupedWithPrevious ? "" : "rounded-tr-sm"}`
                            : `border border-slate-200 bg-white text-slate-800 ${groupedWithPrevious ? "" : "rounded-tl-sm"}`
                        }`}
                      >
                        {!message.isOwn && !groupedWithPrevious ? (
                          <p className="mb-1 text-xs font-bold text-[#0857C9]">
                            {authorName}
                          </p>
                        ) : null}
                        <p className="break-words whitespace-pre-wrap">
                          {message.content}
                        </p>
                        {showTime ? (
                          <p
                            className={`mt-1 text-right text-[11px] ${message.isOwn ? "text-white" : "text-slate-500"}`}
                          >
                            <time dateTime={message.createdAt}>{time}</time>
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="max-w-sm text-center text-sm text-slate-600">
                  {t("noMessages")}
                </p>
              </div>
            )}
          </div>
          {newMessageCount > 0 ? (
            <button
              type="button"
              onClick={jumpToLatestMessage}
              className="absolute bottom-3 left-1/2 flex min-h-11 w-max max-w-[90%] -translate-x-1/2 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0857C9] px-4 py-2 text-sm font-bold text-white shadow-md hover:bg-blue-800"
            >
              {formatNewChatMessages(newMessageCount, locale)}
              <span aria-hidden="true">↓</span>
            </button>
          ) : null}
        </div>

        {sendError ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
            {sendError}
          </p>
        ) : null}
        {tripReturnDateIsPast ? (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
            {t("tripEndedNotice")}
          </p>
        ) : readOnly ? (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
            {t("chatReadOnly")}
          </p>
        ) : (
          <form
            onSubmit={submit}
            className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-1"
          >
            <label className="sr-only" htmlFor="trip-chat-message">
              {t("messagePlaceholder")}
            </label>
            <textarea
              id="trip-chat-message"
              aria-describedby="trip-chat-keyboard-hint"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              onKeyDown={(event) => {
                // Algunos navegadores indican la composición solo con el código 229.
                if (
                  event.key !== "Enter" ||
                  event.shiftKey ||
                  event.nativeEvent.isComposing ||
                  event.nativeEvent.keyCode === 229
                ) {
                  return;
                }
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }}
              maxLength={CHAT_MESSAGE_MAX_LENGTH}
              rows={2}
              placeholder={t("messagePlaceholder")}
              className="min-h-12 resize-none rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 outline-none placeholder:text-slate-500 focus:border-[#0B6EFD] focus:ring-1 focus:ring-[#0B6EFD]"
            />
            <button
              type="submit"
              aria-label={sending ? t("sending") : t("send")}
              title={sending ? t("sending") : t("send")}
              disabled={!content.trim() || sending}
              className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#0B6EFD] text-white transition hover:bg-[#0857C9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5"
                fill="currentColor"
              >
                <path d="M3.4 2.7 21 11.1a1 1 0 0 1 0 1.8L3.4 21.3a1 1 0 0 1-1.4-1.1l1.4-6.5 9-1.7-9-1.7L2 3.8a1 1 0 0 1 1.4-1.1Z" />
              </svg>
            </button>
            <p
              id="trip-chat-keyboard-hint"
              className="px-1 text-xs text-slate-600"
            >
              {t("chatKeyboardHint")}
            </p>
          </form>
        )}
      </div>
    </section>
  );
}

function ChatSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4">
      <p className="sr-only">{label}</p>
      {[
        "w-2/5",
        "ml-auto w-1/3 bg-blue-100",
        "w-1/2",
        "ml-auto w-1/4 bg-blue-100",
      ].map((shape) => (
        <div
          key={shape}
          aria-hidden="true"
          className={`h-12 animate-pulse rounded-2xl bg-slate-200 motion-reduce:animate-none ${shape}`}
        />
      ))}
    </div>
  );
}

/** Campana para silenciar los avisos del chat, en la cabecera de la página. */
export function ChatMuteToggle({
  slug,
  locale,
}: {
  slug: string;
  locale: SupportedLocale;
}) {
  const [chatMuted, setChatMuted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/trips/${slug}/notification-preferences`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((preference: { chatMuted?: unknown } | null) => {
        if (typeof preference?.chatMuted === "boolean")
          setChatMuted(preference.chatMuted);
      })
      .catch(() => undefined);
  }, [slug]);

  async function toggle() {
    if (saving) return;
    const nextMuted = !chatMuted;
    setSaving(true);
    setChatMuted(nextMuted);
    try {
      const response = await fetch(
        `/api/trips/${slug}/notification-preferences`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chatMuted: nextMuted }),
        },
      );
      if (!response.ok) throw new Error("Error");
    } catch {
      setChatMuted(!nextMuted);
    } finally {
      setSaving(false);
    }
  }

  // Con aria-pressed el nombre accesible no cambia (patrón de botón
  // conmutador de WAI-ARIA APG): «Silenciar avisos del chat», pulsado =
  // silenciado. El title visible sí describe la acción siguiente.
  return (
    <button
      type="button"
      disabled={saving}
      onClick={toggle}
      aria-pressed={chatMuted}
      aria-label={translate(locale, "muteChatNotifications")}
      title={translate(
        locale,
        chatMuted ? "unmuteChatNotifications" : "muteChatNotifications",
      )}
      className={`grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-300 text-slate-700 transition disabled:opacity-50 ${
        chatMuted
          ? "bg-slate-100 hover:bg-slate-200"
          : "bg-white hover:bg-slate-50"
      }`}
    >
      {chatMuted ? (
        <BellOffIcon className="size-5" />
      ) : (
        <BellIcon className="size-5" />
      )}
    </button>
  );
}
