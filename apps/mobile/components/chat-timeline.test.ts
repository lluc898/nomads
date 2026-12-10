import { describe, expect, it } from "vitest";

import { areChatTimelinePropsEqual } from "./chat-timeline-props";

describe("ChatTimeline", () => {
  it("keeps history props equal when only composer state changes", () => {
    const stableProps = {
      timeline: [],
      locale: "en" as const,
      timeFormatter: new Intl.DateTimeFormat("en"),
      t: (key: string) => key,
    };
    const first = { ...stableProps, content: "first" };
    const next = { ...stableProps, content: "first and second" };

    expect(areChatTimelinePropsEqual(first, next)).toBe(true);
  });

  it("updates history when its timeline or locale changes", () => {
    const stableProps = {
      timeline: [],
      locale: "en" as const,
      timeFormatter: new Intl.DateTimeFormat("en"),
      t: (key: string) => key,
    };

    expect(
      areChatTimelinePropsEqual(stableProps, {
        ...stableProps,
        timeline: [{ type: "day", key: "day", day: "2026-12-10" }],
      }),
    ).toBe(false);
    expect(
      areChatTimelinePropsEqual(stableProps, {
        ...stableProps,
        locale: "es",
      }),
    ).toBe(false);
  });
});
