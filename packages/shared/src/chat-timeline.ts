import { translate, type SupportedLocale } from "./i18n";

/** Consecutive messages from the same author closer than this are grouped. */
export const CHAT_GROUP_WINDOW_MS = 5 * 60_000;

const DAY_MS = 86_400_000;

type TimelineMessage = {
  id: string;
  createdAt: string;
  kind: "message" | "system";
  author: { userId: string };
};

export type ChatTimelineItem<M extends TimelineMessage> =
  | { type: "day"; key: string; day: string }
  | {
      type: "message";
      key: string;
      message: M;
      /** Same author as the previous bubble: hide avatar and name. */
      groupedWithPrevious: boolean;
      /** Only the last bubble of a group (or a system message in a new minute) shows its time. */
      showTime: boolean;
    };

/**
 * Calendar day (YYYY-MM-DD) of an instant in the given IANA time zone.
 * Without `timeZone`, the runtime's local zone is used.
 */
export function chatDayKey(value: string | Date, timeZone?: string) {
  const date = new Date(value);
  if (!timeZone) {
    // Local zone: plain Date getters (Hermes lacks reliable formatToParts).
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  const shifted = new Date(date.toLocaleString("en-US", { timeZone }));
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}-${String(shifted.getDate()).padStart(2, "0")}`;
}

function dayIndex(dayKey: string) {
  return Math.round(Date.parse(`${dayKey}T00:00:00Z`) / DAY_MS);
}

function minuteIndex(value: string) {
  return Math.floor(Date.parse(value) / 60_000);
}

/**
 * Inserts day separators and computes grouping for a chronological list of
 * chat messages.
 */
export function buildChatTimeline<M extends TimelineMessage>(
  messages: readonly M[],
  timeZone?: string,
): ChatTimelineItem<M>[] {
  const days = messages.map((message) =>
    chatDayKey(message.createdAt, timeZone),
  );
  const grouped = messages.map((message, index) => {
    const previous = messages[index - 1];
    return Boolean(
      previous &&
      message.kind === "message" &&
      previous.kind === "message" &&
      previous.author.userId === message.author.userId &&
      days[index] === days[index - 1] &&
      Date.parse(message.createdAt) - Date.parse(previous.createdAt) <
        CHAT_GROUP_WINDOW_MS,
    );
  });

  const items: ChatTimelineItem<M>[] = [];
  messages.forEach((message, index) => {
    const day = days[index]!;
    if (day !== days[index - 1])
      items.push({ type: "day", key: `day-${day}`, day });
    const previous = messages[index - 1];
    const showTime =
      message.kind === "system"
        ? !previous ||
          day !== days[index - 1] ||
          minuteIndex(previous.createdAt) !== minuteIndex(message.createdAt)
        : !grouped[index + 1];
    items.push({
      type: "message",
      key: message.id,
      message,
      groupedWithPrevious: grouped[index]!,
      showTime,
    });
  });
  return items;
}

/** "Hoy", "Ayer" or "16 de diciembre" (with the year when it is not the current one). */
export function formatChatDay(
  dayKey: string,
  locale: SupportedLocale,
  now: Date = new Date(),
  timeZone?: string,
) {
  const today = chatDayKey(now, timeZone);
  const difference = dayIndex(today) - dayIndex(dayKey);
  if (difference === 0) return translate(locale, "today");
  if (difference === 1) return translate(locale, "yesterday");
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: dayKey.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dayKey}T00:00:00Z`));
}

/**
 * Compact timestamp for conversation lists: time today, "Ayer", weekday
 * within the last week, otherwise "14 nov" (plus the year if not current).
 */
export function formatConversationTime(
  value: string,
  locale: SupportedLocale,
  now: Date = new Date(),
  timeZone?: string,
) {
  const day = chatDayKey(value, timeZone);
  const today = chatDayKey(now, timeZone);
  const difference = dayIndex(today) - dayIndex(day);
  if (difference <= 0)
    return new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    }).format(new Date(value));
  if (difference === 1) return translate(locale, "yesterday");
  if (difference < 7)
    return new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    }).format(new Date(`${day}T00:00:00Z`));
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}
