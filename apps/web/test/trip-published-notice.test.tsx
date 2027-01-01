// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TripPublishedNotice } from "@/app/viajes/[slug]/trip-published-notice";

describe("TripPublishedNotice", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    window.history.replaceState({}, "", "/viajes/mallorca-paris?published=1");
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root.render(
        <TripPublishedNotice slug="mallorca-paris" text="Viaje publicado." />,
      ),
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("shows an accessible success status and removes the one-time URL marker", () => {
    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute("aria-live")).toBe("polite");
    expect(status?.textContent).toBe("Viaje publicado.");
    expect(window.location.pathname).toBe("/viajes/mallorca-paris");
    expect(window.location.search).toBe("");
  });
});
