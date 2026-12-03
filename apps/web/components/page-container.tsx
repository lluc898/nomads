/**
 * Contenedor de página con anchos documentados (ver
 * design-plans/ui-review-web-2026-12-03.md, UI-012):
 * - wide: listados y rejillas (Home, /buscar, /mis-viajes).
 * - content: dos columnas o área de lectura ancha (detalle y chat).
 * - narrow: lectura y formularios de una columna.
 * El espaciado superior reserva la cabecera fija del sitio.
 */
const widths = {
  wide: "max-w-7xl",
  content: "max-w-5xl",
  narrow: "max-w-3xl",
} as const;

export function PageContainer({
  width = "narrow",
  headerOffset = true,
  className = "",
  children,
}: {
  width?: keyof typeof widths;
  /** false cuando la página no muestra la cabecera fija (primer acceso). */
  headerOffset?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`mx-auto w-full px-5 pb-14 ${headerOffset ? "pt-28 md:pt-32" : "pt-10 sm:pt-14"} ${widths[width]} ${className}`}
    >
      {children}
    </section>
  );
}
