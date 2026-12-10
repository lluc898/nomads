import { formatChatDay, formatSystemMessage } from "@viajeroshub/shared";
import { memo } from "react";
import { Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import {
  areChatTimelinePropsEqual,
  type ChatTimelineProps,
} from "./chat-timeline-props";

function ChatTimelineContent({
  timeline,
  locale,
  timeFormatter,
  t,
}: ChatTimelineProps) {
  return timeline.map((item) => {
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

    const authorName = message.author.name ?? `@${message.author.username}`;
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
          <Text className={message.isOwn ? "text-white" : "text-slate-800"}>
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
  });
}

/** Props exclude composer state so typing leaves the history subtree memoized. */
export const ChatTimeline = memo(
  ChatTimelineContent,
  areChatTimelinePropsEqual,
);
