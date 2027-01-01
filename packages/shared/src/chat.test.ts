import { describe, expect, it } from "vitest";

import {
  CHAT_MESSAGE_MAX_LENGTH,
  formatSystemMessageForLocale,
  getNewChatMessages,
  mergeChatMessages,
  sendChatMessageSchema,
  updateChatNewMessageCount,
  type ChatMessageLoad,
  type ChatMessage,
} from "./chat";

const chatMessage = (id: string, createdAt: string): ChatMessage => ({
  id,
  content: id,
  createdAt,
  isOwn: false,
  kind: "message",
  systemAction: null,
  author: {
    userId: "00000000-0000-4000-8000-000000000001",
    name: "Ana",
    username: "ana",
    image: null,
  },
});

describe("mergeChatMessages", () => {
  it("deduplica por id y ordena por fecha e id", () => {
    const first = chatMessage(
      "00000000-0000-4000-8000-000000000002",
      "2025-01-01T10:00:00.000Z",
    );
    const tied = chatMessage(
      "00000000-0000-4000-8000-000000000003",
      "2025-01-01T10:00:00.000Z",
    );
    const later = chatMessage(
      "00000000-0000-4000-8000-000000000004",
      "2025-01-01T10:00:01.000Z",
    );
    expect(mergeChatMessages([later, first], [tied, first])).toEqual([
      first,
      tied,
      later,
    ]);
  });
});

describe("updateChatNewMessageCount", () => {
  const prior = chatMessage("1", "2025-01-01T10:00:00.000Z");
  const remote = chatMessage("2", "2025-01-01T10:01:00.000Z");
  const secondRemote = chatMessage("3", "2025-01-01T10:02:00.000Z");

  it("counts each remote message in real-time batches while reading history", () => {
    const own = { ...chatMessage("4", remote.createdAt), isOwn: true };
    const system = {
      ...chatMessage("5", remote.createdAt),
      kind: "system",
    } as const;
    const lateCommit = chatMessage("0", "2025-01-01T09:59:30.000Z");
    const previous = [prior];
    const next = mergeChatMessages(previous, [
      prior,
      lateCommit,
      remote,
      secondRemote,
      own,
      system,
    ]);
    const count = updateChatNewMessageCount(0, {
      type: "realtime",
      nearBottom: false,
      newMessages: getNewChatMessages(previous, next),
    });

    expect(count).toBe(3);

    const latest = chatMessage("6", "2025-01-01T10:03:00.000Z");
    const refreshed = mergeChatMessages(next, [secondRemote, latest]);
    expect(
      updateChatNewMessageCount(count, {
        type: "realtime",
        nearBottom: false,
        newMessages: getNewChatMessages(next, refreshed),
      }),
    ).toBe(4);
  });

  it.each<ChatMessageLoad>(["history", "resync"])(
    "keeps the existing count on a %s load",
    (type) => {
      expect(
        updateChatNewMessageCount(2, {
          type,
          nearBottom: false,
          newMessages: [remote, secondRemote],
        }),
      ).toBe(2);
    },
  );

  it("ignores real-time arrivals close to the end and resets on return", () => {
    expect(
      updateChatNewMessageCount(0, {
        type: "realtime",
        nearBottom: true,
        newMessages: [remote],
      }),
    ).toBe(0);
    expect(updateChatNewMessageCount(3, { type: "reachedBottom" })).toBe(0);
  });
});

describe("sendChatMessageSchema", () => {
  it("trims valid messages", () => {
    expect(sendChatMessageSchema.parse({ content: "  Hola grupo  " })).toEqual({
      content: "Hola grupo",
    });
  });

  it("rejects empty and oversized messages", () => {
    expect(sendChatMessageSchema.safeParse({ content: "   " }).success).toBe(
      false,
    );
    expect(
      sendChatMessageSchema.safeParse({
        content: "a".repeat(CHAT_MESSAGE_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
  });
});

describe("formatSystemMessageForLocale", () => {
  it("translates joined messages to English exactly once", () => {
    expect(formatSystemMessageForLocale("en", "joined", "Ana")).toBe(
      "Ana joined the group.",
    );
  });

  it("retains raw content when the action is null or unknown", () => {
    expect(formatSystemMessageForLocale("en", null, "Ana", "Ana se unió")).toBe(
      "Ana se unió",
    );
  });
});
