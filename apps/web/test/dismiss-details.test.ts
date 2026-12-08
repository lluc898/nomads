import { describe, expect, it, vi } from "vitest";

import { dismissDetails } from "@/lib/dismiss-details";

type Listener = (event: unknown) => void;

function listeners() {
  const byType = new Map<string, Listener>();
  return {
    addEventListener: (type: string, listener: Listener) =>
      void byType.set(type, listener),
    removeEventListener: (type: string) => void byType.delete(type),
    emit: (type: string, event: unknown = {}) => byType.get(type)?.(event),
  };
}

function setup() {
  const inside = { closest: () => null };
  const link = { closest: (selector: string) => selector };
  const focus = vi.fn();
  const element = listeners();
  const details = {
    ...element,
    open: true,
    contains: (node: unknown) => node === inside || node === link,
    querySelector: () => ({ focus }),
  };
  const page = listeners();
  const cleanup = dismissDetails(
    details as unknown as HTMLDetailsElement,
    page as unknown as Document,
  );
  return { details, page, inside, link, focus, cleanup };
}

describe("dismissDetails", () => {
  it("cierra al pulsar fuera, pero no dentro", () => {
    const { details, page, inside } = setup();
    page.emit("pointerdown", { target: inside });
    expect(details.open).toBe(true);
    page.emit("pointerdown", { target: {} });
    expect(details.open).toBe(false);
  });

  it("cierra con Escape y devuelve el foco al summary", () => {
    const { details, page, focus } = setup();
    page.emit("keydown", { key: "Enter" });
    expect(details.open).toBe(true);
    page.emit("keydown", { key: "Escape" });
    expect(details.open).toBe(false);
    expect(focus).toHaveBeenCalledOnce();
    page.emit("keydown", { key: "Escape" });
    expect(focus).toHaveBeenCalledOnce();
  });

  it("cierra al usar un enlace, pero no con otros clics de dentro", () => {
    const { details, inside, link } = setup();
    details.emit("click", { target: inside });
    expect(details.open).toBe(true);
    details.emit("click", { target: link });
    expect(details.open).toBe(false);
  });

  it("cierra al enviar un formulario del menú", () => {
    const { details } = setup();
    details.emit("submit");
    expect(details.open).toBe(false);
  });

  it("retira los listeners al limpiar", () => {
    const { details, page, cleanup } = setup();
    cleanup();
    page.emit("pointerdown", { target: {} });
    page.emit("keydown", { key: "Escape" });
    details.emit("submit");
    expect(details.open).toBe(true);
  });
});
