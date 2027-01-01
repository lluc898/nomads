// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ShareTripButton } from "@/app/viajes/[slug]/share-trip-button";

const slug = "palma-paris";
const title = "Viaje a París";
const label = "Compartir";
const copiedLabel = "Enlace copiado";
const manualCopyLabel = "Copia este enlace";
const url = `${window.location.origin}/viajes/${slug}`;

describe("ShareTripButton", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const writeText = vi.fn<(text: string) => Promise<void>>();

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    writeText.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);

    await act(async () => {
      root.render(
        <ShareTripButton
          slug={slug}
          title={title}
          label={label}
          copiedLabel={copiedLabel}
          manualCopyLabel={manualCopyLabel}
        />,
      );
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function button() {
    const element = container.querySelector("button");
    expect(element).not.toBeNull();
    return element!;
  }

  async function clickShare() {
    await act(async () => button().click());
  }

  it("announces a successful copy in the existing polite status region", async () => {
    const status = container.querySelector(
      '[role="status"][aria-live="polite"]',
    );
    expect(status?.textContent).toBe("");
    expect(button().textContent).toBe(label);

    await clickShare();

    expect(writeText).toHaveBeenCalledExactlyOnceWith(url);
    expect(status?.textContent).toBe(copiedLabel);
    expect(button().textContent).toBe(copiedLabel);
    expect(button().hasAttribute("aria-label")).toBe(false);
    expect(container.querySelector("input")).toBeNull();
  });

  it.each(["clipboard rejects", "clipboard is unavailable"] as const)(
    "shows a labelled, selectable URL when the %s",
    async (failure) => {
      if (failure === "clipboard rejects") {
        writeText.mockRejectedValueOnce(
          new DOMException("Denied", "NotAllowedError"),
        );
      } else {
        vi.stubGlobal("navigator", {});
      }

      await clickShare();

      const input = container.querySelector("input");
      expect(input?.readOnly).toBe(true);
      expect(input?.value).toBe(url);
      expect(input?.labels?.[0]?.textContent).toBe(manualCopyLabel);
      input?.focus();
      expect(input?.selectionStart).toBe(0);
      expect(input?.selectionEnd).toBe(url.length);
      expect(container.querySelector('[role="status"]')?.textContent).not.toBe(
        copiedLabel,
      );
    },
  );

  it("falls back to copying when native sharing fails", async () => {
    const share = vi.fn().mockRejectedValue(new Error("Share failed"));
    vi.stubGlobal("navigator", { share, clipboard: { writeText } });

    await clickShare();

    expect(share).toHaveBeenCalledExactlyOnceWith({ title, text: title, url });
    expect(writeText).toHaveBeenCalledExactlyOnceWith(url);
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      copiedLabel,
    );
  });

  it("does not copy or show feedback when native sharing is cancelled", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("Cancelled", "AbortError"));
    vi.stubGlobal("navigator", { share, clipboard: { writeText } });

    await clickShare();

    expect(share).toHaveBeenCalledOnce();
    expect(writeText).not.toHaveBeenCalled();
    expect(button().textContent).toBe(label);
    expect(container.querySelector("input")).toBeNull();
  });
});
