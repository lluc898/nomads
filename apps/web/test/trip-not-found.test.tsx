// @vitest-environment happy-dom

import { translate } from "@viajeroshub/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import TripNotFound from "@/app/viajes/[slug]/not-found";
import { I18nProvider } from "@/components/i18n-provider";

it.each([
  ["es", "Este viaje no existe o ya no está disponible"],
  ["ca", "Aquest viatge no existeix o ja no està disponible"],
] as const)(
  "renders the visitor header and trip recovery links in %s",
  (locale, title) => {
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(
      <I18nProvider initialLocale={locale}>
        <TripNotFound />
      </I18nProvider>,
    );

    expect(container.querySelector('header a[href="/"]')).not.toBeNull();
    const main = container.querySelector("main");
    expect(main?.querySelector("h1")?.textContent).toBe(title);
    expect(main?.querySelector('a[href="/buscar"]')?.textContent).toBe(
      translate(locale, "navExplore"),
    );
    expect(main?.querySelector('a[href="/crear"]')?.textContent).toBe(
      translate(locale, "navCreate"),
    );
  },
);
