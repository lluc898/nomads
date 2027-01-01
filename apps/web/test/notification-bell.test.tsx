// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/components/i18n-provider";
import { NotificationBell } from "@/components/notification-bell";

describe("NotificationBell", () => {
  let events: EventTarget;

  beforeEach(() => {
    vi.stubGlobal(
      "EventSource",
      class extends EventTarget {
        constructor() {
          super();
          events = this;
        }

        close = vi.fn();
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    [0, "Notificaciones"],
    [1, "Notificaciones, 1 sin leer"],
    [3, "Notificaciones, 3 sin leer"],
    [120, "Notificaciones, 120 sin leer"],
  ] as const)("names the link with %i unread notifications", (count, name) => {
    render(
      <I18nProvider initialLocale="es">
        <NotificationBell initialUnreadCount={count} />
      </I18nProvider>,
    );

    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe("/notificaciones");
    if (count > 0) {
      const badge = screen.getByText(count > 99 ? "99+" : String(count));
      expect(badge.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("updates the accessible name when the unread count changes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ unreadCount: 0 })),
    );
    render(
      <I18nProvider initialLocale="es">
        <NotificationBell initialUnreadCount={3} />
      </I18nProvider>,
    );
    const link = screen.getByRole("link", {
      name: "Notificaciones, 3 sin leer",
    });

    fireEvent(events, new Event("notifications"));

    expect(await screen.findByRole("link", { name: "Notificaciones" })).toBe(
      link,
    );
  });
});
