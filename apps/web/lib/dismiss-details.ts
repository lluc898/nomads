/**
 * Convierte un `<details>` en un menú flotante: se cierra al pulsar fuera, con
 * Escape (devolviendo el foco al `summary`) y al usar uno de sus enlaces o
 * formularios. Devuelve la función que retira los listeners.
 */
export function dismissDetails(
  details: HTMLDetailsElement,
  page: Pick<Document, "addEventListener" | "removeEventListener">,
) {
  function onPointerDown(event: Event) {
    if (details.open && !details.contains(event.target as Node))
      details.open = false;
  }
  function onKeyDown(event: Event) {
    if (!details.open || (event as KeyboardEvent).key !== "Escape") return;
    details.open = false;
    details.querySelector("summary")?.focus();
  }
  function onClick(event: Event) {
    if ((event.target as Element).closest("a[href]")) details.open = false;
  }
  function onSubmit() {
    details.open = false;
  }

  // `pointerdown` cubre ratón y táctil; iOS no emite `mousedown` en el
  // documento al tocar zonas no interactivas.
  page.addEventListener("pointerdown", onPointerDown);
  page.addEventListener("keydown", onKeyDown);
  details.addEventListener("click", onClick);
  details.addEventListener("submit", onSubmit);
  return () => {
    page.removeEventListener("pointerdown", onPointerDown);
    page.removeEventListener("keydown", onKeyDown);
    details.removeEventListener("click", onClick);
    details.removeEventListener("submit", onSubmit);
  };
}
