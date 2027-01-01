// @vitest-environment happy-dom

import type { AppNotification } from "@viajeroshub/shared";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/components/i18n-provider";

import { NotificationList } from "../app/notificaciones/notification-list";

const notification: AppNotification = {
  id: "notification-1",
  type: "join_request",
  tripSlug: "mallorca-paris",
  tripTitle: "Mallorca a París",
  actorName: "Ana",
  actorUsername: null,
  actorImage: null,
  requestId: "request-1",
  preview: null,
  isRead: false,
  createdAt: "2026-10-27T12:00:00.000Z",
};

function renderList() {
  return render(
    <I18nProvider initialLocale="es">
      <NotificationList
        title="Notificaciones"
        initialNotifications={[notification]}
        locale="es"
      />
    </I18nProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("NotificationList review feedback", () => {
  it.each([
    [404, "request_not_found", "No se ha encontrado la solicitud."],
  ] as const)(
    "shows a non-actionable API error for %i and removes the review buttons",
    async (status, code, message) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(Response.json({ code }, { status })),
      );
      renderList();

      fireEvent.click(screen.getByRole("button", { name: "Aceptar" }));

      expect((await screen.findByRole("alert")).textContent).toContain(message);
      expect(screen.queryByRole("button", { name: "Aceptar" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Rechazar" })).toBeNull();
    },
  );

  it("keeps Reject available after accept fails because the trip is full", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(Response.json({ ok: true }))
        .mockResolvedValueOnce(
          Response.json({ code: "trip_full" }, { status: 409 }),
        ),
    );
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Aceptar" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Viaje completo",
    );
    expect(screen.queryByRole("button", { name: "Aceptar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));

    expect((await screen.findByRole("status")).textContent).toContain(
      "Solicitud rechazada.",
    );
  });

  it("keeps the buttons for a transient server error so the person can retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ code: "unexpected_error" }, { status: 500 }),
        ),
    );
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Aceptar" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Algo ha fallado. Inténtalo de nuevo.",
    );
    expect(screen.getByRole("button", { name: "Aceptar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Rechazar" })).toBeTruthy();
  });

  it("shows a translated success result instead of removing the buttons silently", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ ok: true })),
    );
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Aceptar" }));

    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain(
        "Solicitud aceptada.",
      ),
    );
    expect(screen.queryByRole("button", { name: "Aceptar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rechazar" })).toBeNull();
  });
});
