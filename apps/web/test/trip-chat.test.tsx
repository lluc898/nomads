// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { translate, type ChatMessage } from "@viajeroshub/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TripChat } from "@/app/viajes/[slug]/trip-chat";
import { I18nProvider } from "@/components/i18n-provider";

const slug = "palma-paris";
const locale = "es";
const message: ChatMessage = {
  id: "00000000-0000-4000-8000-000000000001",
  content: "Nos vemos en París",
  createdAt: "2027-01-01T10:00:00Z",
  isOwn: true,
  kind: "message",
  systemAction: null,
  author: {
    userId: "00000000-0000-4000-8000-000000000002",
    name: "Ana",
    username: null,
    image: null,
  },
};

function messageField() {
  return screen.getByRole<HTMLTextAreaElement>("textbox", {
    name: translate(locale, "messagePlaceholder"),
  });
}

describe("TripChat keyboard shortcuts", () => {
  const postMessage = vi.fn<typeof fetch>();

  beforeEach(async () => {
    postMessage
      .mockReset()
      .mockImplementation(async () => Response.json(message));
    vi.stubGlobal("fetch", (url: RequestInfo | URL, options?: RequestInit) =>
      options?.method === "POST"
        ? postMessage(url, options)
        : Promise.resolve(Response.json({ messages: [] })),
    );
    vi.stubGlobal(
      "EventSource",
      class extends EventTarget {
        close = vi.fn();
      },
    );
    render(
      <I18nProvider initialLocale={locale}>
        <TripChat slug={slug} locale={locale} />
      </I18nProvider>,
    );
    await screen.findByText(translate(locale, "noMessages"));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("sends the trimmed message on Enter and clears the composer", async () => {
    const user = userEvent.setup();
    await user.type(messageField(), `  ${message.content}  `);

    await user.keyboard("{Enter}");

    expect(postMessage).toHaveBeenCalledExactlyOnceWith(
      `/api/trips/${slug}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: message.content }),
      },
    );
    await screen.findByText(message.content);
    expect(messageField().value).toBe("");
  });

  it("inserts a newline on Shift+Enter and sends both lines on Enter", async () => {
    const user = userEvent.setup();
    await user.type(messageField(), "Primera línea");

    await user.keyboard("{Shift>}{Enter}{/Shift}Segunda línea");

    expect(messageField().value).toBe("Primera línea\nSegunda línea");
    expect(postMessage).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");

    expect(postMessage).toHaveBeenCalledExactlyOnceWith(
      `/api/trips/${slug}/messages`,
      expect.objectContaining({
        body: JSON.stringify({ content: "Primera línea\nSegunda línea" }),
      }),
    );
  });

  it.each([{ isComposing: true }, { keyCode: 229 }])(
    "leaves Enter to the input method with %o",
    (composition) => {
      fireEvent.change(messageField(), { target: { value: "日本語" } });

      expect(
        fireEvent.keyDown(messageField(), { key: "Enter", ...composition }),
      ).toBe(true);
      expect(postMessage).not.toHaveBeenCalled();
    },
  );

  it("sends only once when Enter is pressed again during the POST", async () => {
    let resolvePost!: (response: Response) => void;
    postMessage.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolvePost = resolve;
      }),
    );
    const user = userEvent.setup();
    await user.type(messageField(), message.content);

    await user.keyboard("{Enter}");
    const sendButton = screen.getByRole<HTMLButtonElement>("button", {
      name: translate(locale, "sending"),
    });
    expect(sendButton.disabled).toBe(true);
    await user.keyboard("{Enter}");

    expect(postMessage).toHaveBeenCalledTimes(1);
    resolvePost(Response.json(message));
    await screen.findByText(message.content);
  });

  it.each(["", "   "])("does not send a blank draft %j", async (draft) => {
    const user = userEvent.setup();
    const field = messageField();
    fireEvent.change(field, { target: { value: draft } });
    field.focus();

    await user.keyboard("{Enter}");

    expect(postMessage).not.toHaveBeenCalled();
    expect(field.value).toBe(draft);
  });
});
