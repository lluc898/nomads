// @vitest-environment happy-dom

import { translate } from "@viajeroshub/shared";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SearchLoading from "@/app/buscar/loading";
import MessagesLoading from "@/app/mensajes/loading";
import MyTripsLoading from "@/app/mis-viajes/loading";
import TripLoading from "@/app/viajes/[slug]/loading";

vi.mock("@/components/error-site-header", () => ({
  ErrorSiteHeader: () => <header />,
}));
vi.mock("@/components/i18n-provider", () => ({
  useI18n: () => ({
    t: (key: Parameters<typeof translate>[1]) => translate("es", key),
  }),
}));

const loadingPages = [
  ["search", SearchLoading],
  ["trip detail", TripLoading],
  ["my trips", MyTripsLoading],
  ["messages", MessagesLoading],
] as const;

describe("route loading skeletons", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  it.each(loadingPages)(
    "%s loading has one localized live region and reduced-motion-safe blocks",
    async (_name, Loading) => {
      await act(async () => root.render(<Loading />));

      const liveRegions = container.querySelectorAll('[role="status"]');
      const srOnlyText = Array.from(container.querySelectorAll(".sr-only"));
      const reducedMotionBlocks = Array.from(
        container.querySelectorAll("[class]"),
      ).filter((node) =>
        node.className
          .toString()
          .split(/\s+/)
          .includes("motion-reduce:animate-none"),
      );

      expect(liveRegions).toHaveLength(1);
      expect(srOnlyText.map((node) => node.textContent)).toContain(
        translate("es", "loading"),
      );
      expect(reducedMotionBlocks.length).toBeGreaterThan(0);
    },
  );

  it("keeps the trip detail skeleton at the real page breakpoint", async () => {
    await act(async () => root.render(<TripLoading />));

    const detailLayout = Array.from(container.querySelectorAll("section")).find(
      (section) => section.className.includes("lg:grid-cols-[1fr_20rem]"),
    );
    expect(detailLayout?.className).toContain("gap-6");
    expect(detailLayout?.className).toContain("py-10");
    expect(detailLayout?.className).not.toContain("md:grid-cols");
    expect(detailLayout?.querySelector(".space-y-6")).not.toBeNull();
  });
});
