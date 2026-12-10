import { describe, expect, it } from "vitest";

import {
  CHAT_MESSAGE_MAX_LENGTH,
  formatSystemMessageForLocale,
  mergeChatMessages,
  sendChatMessageSchema,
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
