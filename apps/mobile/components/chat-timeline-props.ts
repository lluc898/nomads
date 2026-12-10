import type {
  ChatMessage,
  ChatTimelineItem,
  SupportedLocale,
  TranslationKey,
} from "@viajeroshub/shared";

export type ChatTimelineProps = {
  timeline: ChatTimelineItem<ChatMessage>[];
  locale: SupportedLocale;
  timeFormatter: Intl.DateTimeFormat;
  t: (key: TranslationKey, values?: Record<string, string | number>) => string;
};

export function areChatTimelinePropsEqual(
  previous: ChatTimelineProps,
  next: ChatTimelineProps,
) {
  return (
    previous.timeline === next.timeline &&
    previous.locale === next.locale &&
    previous.timeFormatter === next.timeFormatter &&
    previous.t === next.t
  );
}
