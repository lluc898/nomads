// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { translate } from "@viajeroshub/shared";
import { CreateTripForm } from "@/app/crear/trip-form";

const mocks = vi.hoisted(() => ({
  createTripAction: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/app/crear/actions", () => ({
  createTripAction: mocks.createTripAction,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/components/i18n-provider", () => ({
  useI18n: () => ({
    locale: "es",
    t: (
      key: Parameters<typeof translate>[1],
      values?: Record<string, string | number>,
    ) => translate("es", key, values),
  }),
}));
vi.mock("@/components/icons", () => ({
  PlusIcon: "span",
  TrashIcon: "span",
}));
vi.mock("@/components/location-combobox", () => ({
  LocationCombobox: ({ name }: { name: string }) => (
    <input
      type="hidden"
      name={name}
      value={`country:${name === "origin" ? "ES" : "FR"}`}
    />
  ),
}));
vi.mock("@/components/travel-date-picker", () => ({
  TravelDatePicker: () => (
    <>
      <input type="hidden" name="departureDate" value="2027-06-10" />
      <input type="hidden" name="returnDate" value="2027-06-17" />
    </>
  ),
}));

describe("CreateTripForm", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      callback(0),
    );
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    mocks.createTripAction.mockReset().mockResolvedValue({
      ok: true,
      slug: "mallorca-paris",
    });
    mocks.push.mockReset();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<CreateTripForm />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function clickButton(label: string) {
    const button = Array.from(container.querySelectorAll("button")).find(
      (candidate) => candidate.textContent?.trim() === label,
    );
    expect(button).toBeDefined();
    await act(async () => button?.click());
  }

  async function goToPublishStep() {
    for (let index = 0; index < 4; index += 1) {
      await clickButton("Siguiente");
    }
  }

  it("opens the created trip after a successful publish", async () => {
    await goToPublishStep();
    await clickButton("Publicar viaje");

    expect(mocks.createTripAction).toHaveBeenCalledOnce();
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith(
      "/viajes/mallorca-paris?published=1",
    );
  });

  it("keeps the existing error and fix-step path when publishing fails", async () => {
    mocks.createTripAction.mockResolvedValueOnce({
      ok: false,
      message: "No se pudo publicar",
      errors: { origin: ["required"] },
    });
    await goToPublishStep();
    await clickButton("Publicar viaje");

    expect(mocks.push).not.toHaveBeenCalled();
    expect(container.textContent).toContain("No se pudo publicar");
    expect(container.textContent).toContain("Corregir «Ruta y fechas»");
  });
});
