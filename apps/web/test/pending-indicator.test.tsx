// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FormPendingIndicator,
  LinkPendingIndicator,
} from "@/components/pending-indicator";

const { useFormStatusMock, useLinkStatusMock } = vi.hoisted(() => ({
  useFormStatusMock: vi.fn(() => ({ pending: false })),
  useLinkStatusMock: vi.fn(() => ({ pending: false })),
}));

vi.mock("next/link", () => ({ useLinkStatus: useLinkStatusMock }));
vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  useFormStatus: useFormStatusMock,
}));
vi.mock("@/components/i18n-provider", () => ({
  useI18n: () => ({ t: () => "Cargando…" }),
}));

describe("pending indicators", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    useFormStatusMock.mockReturnValue({ pending: false });
    useLinkStatusMock.mockReturnValue({ pending: false });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("announces an active link navigation and renders nothing while idle", async () => {
    await act(async () => root.render(<LinkPendingIndicator />));
    expect(container.querySelector('[role="status"]')).toBeNull();

    useLinkStatusMock.mockReturnValue({ pending: true });
    await act(async () => root.render(<LinkPendingIndicator />));

    const status = container.querySelector('[role="status"]');
    expect(status?.textContent).toBe("Cargando…");
    expect(status?.getAttribute("aria-live")).toBe("polite");
    expect(status?.querySelector("[aria-hidden='true']")?.className).toContain(
      "motion-reduce:animate-none",
    );
  });

  it("announces an active search form submission", async () => {
    useFormStatusMock.mockReturnValue({ pending: true });
    await act(async () => root.render(<FormPendingIndicator />));

    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "Cargando…",
    );
  });
});
