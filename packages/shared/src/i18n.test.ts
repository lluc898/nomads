import { describe, expect, it } from "vitest";

import {
  isSupportedLocale,
  localeForCountry,
  localeFromLanguageHeader,
  supportedLocales,
  translate,
} from "./i18n";
import type { SupportedLocale } from "./i18n";

describe("internationalization", () => {
  it("provides a generic loading label in every supported locale", () => {
    const expected = {
      es: "Cargando…",
      en: "Loading…",
      ca: "Carregant…",
      fr: "Chargement…",
      de: "Wird geladen…",
      it: "Caricamento…",
      pt: "A carregar…",
      nl: "Laden…",
    } satisfies Record<SupportedLocale, string>;

    for (const { code } of supportedLocales) {
      expect(translate(code, "loading")).toBe(expected[code]);
    }
  });

  it("provides the location prompt in every supported locale", () => {
    const expected = {
      es: "Escribe un país, ciudad, IATA o aeropuerto.",
      en: "Type a country, city, IATA code or airport.",
      ca: "Escriu un país, una ciutat, un codi IATA o un aeroport.",
      fr: "Saisissez un pays, une ville, un code IATA ou un aéroport.",
      de: "Gib ein Land, eine Stadt, einen IATA-Code oder einen Flughafen ein.",
      it: "Inserisci un paese, una città, un codice IATA o un aeroporto.",
      pt: "Introduz um país, uma cidade, um código IATA ou um aeroporto.",
      nl: "Typ een land, stad, IATA-code of luchthaven.",
    } satisfies Record<SupportedLocale, string>;

    for (const { code } of supportedLocales) {
      expect(translate(code, "typeLocation")).toBe(expected[code]);
    }
  });

  it("provides a load error message in every supported locale", () => {
    const expected = {
      es: "No hemos podido cargar este contenido.",
      en: "We could not load this content.",
      ca: "No hem pogut carregar aquest contingut.",
      fr: "Impossible de charger ce contenu.",
      de: "Dieser Inhalt konnte nicht geladen werden.",
      it: "Non è stato possibile caricare questo contenuto.",
      pt: "Não foi possível carregar este conteúdo.",
      nl: "Deze inhoud kon niet worden geladen.",
    } satisfies Record<SupportedLocale, string>;

    for (const { code } of supportedLocales) {
      expect(translate(code, "loadError")).toBe(expected[code]);
    }
  });

  it("maps countries to their default locale", () => {
    expect(localeForCountry("ES")).toBe("es");
    expect(localeForCountry("US")).toBe("en");
    expect(localeForCountry("FR")).toBe("fr");
    expect(localeForCountry("BR")).toBe("pt");
  });

  it("uses the first supported browser language", () => {
    expect(localeFromLanguageHeader("ja,en-US;q=0.9,es;q=0.8")).toBe("en");
    expect(localeFromLanguageHeader("fr-FR,fr;q=0.9")).toBe("fr");
  });

  it("validates locales and interpolates messages", () => {
    expect(isSupportedLocale("de")).toBe(true);
    expect(isSupportedLocale("ja")).toBe(false);
    expect(translate("en", "priceFrom", { price: "€450" })).toBe("From €450");
  });
});
