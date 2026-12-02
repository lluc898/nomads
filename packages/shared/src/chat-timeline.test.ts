import { describe, expect, it } from "vitest";

import {
  buildChatTimeline,
  chatDayKey,
  formatChatDay,
  formatConversationTime,
} from "./chat-timeline";

type Message = {
  id: string;
  createdAt: string;
  kind: "message" | "system";
  author: { userId: string };
};

const message = (
  id: string,
  createdAt: string,
  userId = "alex",
  kind: Message["kind"] = "message",
): Message => ({ id, createdAt, kind, author: { userId } });

const summary = (items: ReturnType<typeof buildChatTimeline<Message>>) =>
  items.map((item) =>
    item.type === "day"
      ? `day:${item.day}`
      : `${item.message.id}${item.groupedWithPrevious ? "+" : ""}${item.showTime ? "@" : ""}`,
  );

describe("chatDayKey", () => {
  it("uses the given local time zone", () => {
    const instant = "2026-12-01T23:30:00Z";
    expect(chatDayKey(instant, "UTC")).toBe("2026-12-01");
    expect(chatDayKey(instant, "Europe/Madrid")).toBe("2026-12-02");
    expect(chatDayKey(instant, "America/New_York")).toBe("2026-12-01");
  });
});

describe("buildChatTimeline", () => {
  it("inserts a separator whenever the local day changes", () => {
    const items = buildChatTimeline(
      [
        message("a", "2026-11-30T15:07:00Z"),
        message("b", "2026-12-01T10:48:00Z", "lluc"),
        message("c", "2026-12-02T14:11:00Z", "lluc"),
      ],
      "UTC",
    );
    expect(summary(items)).toEqual([
      "day:2026-11-30",
      "a@",
      "day:2026-12-01",
      "b@",
      "day:2026-12-02",
      "c@",
    ]);
  });

  it("splits days by the local zone, not UTC", () => {
    const messages = [
      message("a", "2026-12-01T22:50:00Z"),
      message("b", "2026-12-01T23:10:00Z", "lluc"),
    ];
    expect(summary(buildChatTimeline(messages, "UTC"))).toEqual([
      "day:2026-12-01",
      "a@",
      "b@",
    ]);
    expect(summary(buildChatTimeline(messages, "Europe/Madrid"))).toEqual([
      "day:2026-12-01",
      "a@",
      "day:2026-12-02",
      "b@",
    ]);
  });

  it("separates the last day of a year from the first of the next", () => {
    const items = buildChatTimeline(
      [
        message("a", "2026-12-31T23:58:00Z"),
        message("b", "2027-01-01T00:01:00Z"),
      ],
      "UTC",
    );
    expect(summary(items)).toEqual([
      "day:2026-12-31",
      "a@",
      "day:2027-01-01",
      "b@",
    ]);
  });

  it("groups consecutive messages from the same author within five minutes", () => {
    const items = buildChatTimeline(
      [
        message("a", "2026-12-02T10:00:00Z"),
        message("b", "2026-12-02T10:02:00Z"),
        message("c", "2026-12-02T10:06:30Z"),
        message("d", "2026-12-02T10:20:00Z"),
        message("e", "2026-12-02T10:21:00Z", "lluc"),
      ],
      "UTC",
    );
    // b and c join a's group (each gap < 5 min); only c shows the time.
    expect(summary(items)).toEqual([
      "day:2026-12-02",
      "a",
      "b+",
      "c+@",
      "d@",
      "e@",
    ]);
  });

  it("never groups system messages and hides a repeated system minute", () => {
    const items = buildChatTimeline(
      [
        message("a", "2026-12-02T10:00:05Z"),
        message("s1", "2026-12-02T10:00:40Z", "lluc", "system"),
        message("s2", "2026-12-02T10:01:10Z", "lluc", "system"),
        message("b", "2026-12-02T10:01:30Z"),
      ],
      "UTC",
    );
    expect(summary(items)).toEqual(["day:2026-12-02", "a@", "s1", "s2@", "b@"]);
  });

  it("returns an empty list without messages", () => {
    expect(buildChatTimeline([], "UTC")).toEqual([]);
  });
});

describe("formatChatDay", () => {
  const now = new Date("2026-12-02T12:00:00Z");

  it("names today and yesterday", () => {
    expect(formatChatDay("2026-12-02", "es", now, "UTC")).toBe("Hoy");
    expect(formatChatDay("2026-12-01", "es", now, "UTC")).toBe("Ayer");
    expect(formatChatDay("2026-12-01", "en", now, "UTC")).toBe("Yesterday");
  });

  it("shows day and month, adding the year only when it differs", () => {
    expect(formatChatDay("2026-11-14", "es", now, "UTC")).toBe(
      "14 de noviembre",
    );
    expect(formatChatDay("2025-11-14", "es", now, "UTC")).toBe(
      "14 de noviembre de 2025",
    );
  });
});

describe("formatConversationTime", () => {
  const now = new Date("2026-12-02T18:00:00Z");

  it("uses the time today and 'Ayer' yesterday", () => {
    expect(
      formatConversationTime("2026-12-02T17:47:00Z", "es", now, "UTC"),
    ).toBe("17:47");
    expect(
      formatConversationTime("2026-12-01T09:00:00Z", "es", now, "UTC"),
    ).toBe("Ayer");
  });

  it("uses the weekday within the last week and a short date after", () => {
    // 2026-11-28 is a Saturday.
    expect(
      formatConversationTime("2026-11-28T09:00:00Z", "es", now, "UTC"),
    ).toBe("sáb");
    expect(
      formatConversationTime("2026-11-14T09:00:00Z", "es", now, "UTC"),
    ).toBe("14 nov");
    expect(
      formatConversationTime("2025-11-14T09:00:00Z", "es", now, "UTC"),
    ).toBe("14 nov 2025");
  });
});
