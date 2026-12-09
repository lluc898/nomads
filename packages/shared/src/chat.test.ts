import { describe, expect, it } from "vitest";

import {
  CHAT_MESSAGE_MAX_LENGTH,
  formatSystemMessageForLocale,
  sendChatMessageSchema,
} from "./chat";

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
