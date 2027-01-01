// @vitest-environment happy-dom

import { translate } from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import RouteError from "@/app/error";
import { I18nProvider } from "@/components/i18n-provider";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

it("announces the error in the current locale and retries the route on click", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const reset = vi.fn();
  const error = new Error("Database details");
  error.stack = "Private stack trace";
  const locale = "ca";

  try {
    await act(async () => {
      root.render(
        <I18nProvider initialLocale={locale}>
          <RouteError error={error} reset={reset} />
        </I18nProvider>,
      );
    });

    const heading = container.querySelector('[role="alert"] h1');
    const homeLink = container.querySelector('main > div a[href="/"]');
    const retry =
      container.querySelector<HTMLButtonElement>("main > div button");
    const header = container.querySelector("header");
    expect(header?.querySelector('a[href="/"]')).not.toBeNull();
    expect(
      header
        ?.querySelector(
          `nav[aria-label="${translate(locale, "mainNavigation")}"]`,
        )
        ?.querySelector('a[href="/buscar"]')?.textContent,
    ).toBe(translate(locale, "navExplore"));
    expect(heading?.textContent).toBe(translate(locale, "unexpectedError"));
    expect(homeLink?.getAttribute("href")).toBe("/");
    expect(homeLink?.textContent).toBe(translate(locale, "backHome"));
    expect(retry?.textContent).toBe(translate(locale, "retry"));
    expect(container.textContent).not.toContain(error.message);
    expect(container.textContent).not.toContain(error.stack);

    await act(async () => retry?.click());

    expect(refresh).toHaveBeenCalledOnce();
    expect(reset).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
