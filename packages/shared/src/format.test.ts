import { describe, expect, it, vi } from "vitest";

import {
  formatDateRange,
  formatNewChatMessages,
  formatNotificationBellLabel,
  formatParticipants,
  formatPlaces,
  formatPrice,
  isSingular,
} from "./format";
import { supportedLocales, translate } from "./i18n";

const nbsp = /[  ]/g;
const clean = (value: string) => value.replace(nbsp, " ");

describe("formatPrice", () => {
  it("uses the locale currency format without decimals", () => {
    expect(clean(formatPrice(480, "EUR", "es"))).toBe("480 €");
    expect(clean(formatPrice(480, "EUR", "en"))).toBe("€480");
    expect(clean(formatPrice(12500, "EUR", "en"))).toBe("€12,500");
    expect(clean(formatPrice(99.6, "EUR", "es"))).toBe("100 €");
  });

  it("falls back to the ISO code for unknown currencies", () => {
    expect(formatPrice(50, "not-a-currency", "es")).toBe("50 not-a-currency");
  });

  it("feeds priceFrom with an already formatted price", () => {
    expect(
      clean(
        translate("es", "priceFrom", { price: formatPrice(450, "EUR", "es") }),
      ),
    ).toBe("Desde 450 €");
  });
});

describe("formatPlaces", () => {
  it("pluralises in Spanish", () => {
    expect(formatPlaces(1, "es")).toBe("1 plaza disponible");
    expect(formatPlaces(2, "es")).toBe("2 plazas disponibles");
    expect(formatPlaces(0, "es")).toBe("0 plazas disponibles");
  });

  it("uses each locale's plural rules", () => {
    expect(formatPlaces(1, "en")).toBe("1 place available");
    expect(formatPlaces(3, "de")).toBe("3 Plätze verfügbar");
    // French treats 0 and 1 as singular.
    expect(formatPlaces(0, "fr")).toBe("0 place disponible");
  });

  it("has distinct singular and plural texts in every locale", () => {
    for (const { code } of supportedLocales) {
      expect(formatPlaces(1, code)).toMatch(/^1 /);
      expect(formatPlaces(5, code)).toMatch(/^5 /);
      expect(formatPlaces(1, code)).not.toBe(
        formatPlaces(5, code).replace("5", "1"),
      );
      expect(formatParticipants(1, code)).not.toBe(
        formatParticipants(5, code).replace("5", "1"),
      );
    }
  });
});

describe("plural rules without Intl.PluralRules (Hermes)", () => {
  it("does not depend on Intl.PluralRules", () => {
    vi.stubGlobal("Intl", { ...Intl, PluralRules: undefined });
    try {
      expect(formatPlaces(1, "es")).toBe("1 plaza disponible");
      expect(formatParticipants(4, "es")).toBe("4 integrantes");
      expect(formatNewChatMessages(2, "nl")).toBe("2 nieuwe berichten");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("matches Intl.PluralRules for whole counts in every locale", () => {
    for (const { code } of supportedLocales)
      for (let count = 0; count <= 25; count++)
        expect(isSingular(count, code), `${code} ${count}`).toBe(
          // The pt texts are European Portuguese.
          new Intl.PluralRules(code === "pt" ? "pt-PT" : code).select(count) ===
            "one",
        );
  });
});

describe("formatParticipants", () => {
  it("pluralises members", () => {
    expect(formatParticipants(1, "es")).toBe("1 integrante");
    expect(formatParticipants(3, "es")).toBe("3 integrantes");
    expect(formatParticipants(3, "en")).toBe("3 members");
  });
});

describe("formatNewChatMessages", () => {
  it.each([
    ["es", "1 mensaje nuevo", "2 mensajes nuevos"],
    ["en", "1 new message", "2 new messages"],
    ["ca", "1 missatge nou", "2 missatges nous"],
    ["fr", "1 nouveau message", "2 nouveaux messages"],
    ["de", "1 neue Nachricht", "2 neue Nachrichten"],
    ["it", "1 nuovo messaggio", "2 nuovi messaggi"],
    ["pt", "1 nova mensagem", "2 novas mensagens"],
    ["nl", "1 nieuw bericht", "2 nieuwe berichten"],
  ] as const)(
    "uses the complete singular and plural texts in %s",
    (locale, one, other) => {
      expect(formatNewChatMessages(1, locale)).toBe(one);
      expect(formatNewChatMessages(2, locale)).toBe(other);
    },
  );
});

describe("formatNotificationBellLabel", () => {
  it.each([
    ["es", "Notificaciones, 1 sin leer", "Notificaciones, 3 sin leer"],
    ["en", "Notifications, 1 unread", "Notifications, 3 unread"],
    ["ca", "Notificacions, 1 sense llegir", "Notificacions, 3 sense llegir"],
    ["fr", "Notifications, 1 non lue", "Notifications, 3 non lues"],
    [
      "de",
      "Benachrichtigungen, 1 ungelesen",
      "Benachrichtigungen, 3 ungelesen",
    ],
    ["it", "Notifiche, 1 non letta", "Notifiche, 3 non lette"],
    ["pt", "Notificações, 1 por ler", "Notificações, 3 por ler"],
    ["nl", "Meldingen, 1 ongelezen", "Meldingen, 3 ongelezen"],
  ] as const)(
    "formats zero, one and several unread notifications in %s",
    (locale, one, other) => {
      expect(formatNotificationBellLabel(0, locale)).toBe(
        translate(locale, "notifications"),
      );
      expect(formatNotificationBellLabel(1, locale)).toBe(one);
      expect(formatNotificationBellLabel(3, locale)).toBe(other);
    },
  );
});

describe("formatDateRange", () => {
  it("formats ISO dates without shifting the day", () => {
    expect(formatDateRange("2026-12-16", "2026-12-20", "es")).toBe(
      "16 dic 2026 – 20 dic 2026",
    );
    expect(formatDateRange("2027-01-01", "2027-01-31", "en")).toBe(
      "Jan 1, 2027 – Jan 31, 2027",
    );
  });
});
