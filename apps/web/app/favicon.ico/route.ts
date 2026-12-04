// Los navegadores y rastreadores piden /favicon.ico aunque la página declare
// app/icon.svg. Se sirve el mismo SVG para evitar el 404 (mantener sincronizado).
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0B6EFD"/><g transform="translate(11 11) scale(1.75)"><path d="M3 15.5 21 5l-7.2 15-2.5-6-6-2.5L3 15.5Z" fill="#fff"/><path d="m11.3 13.9 4.3-4.3" stroke="#0B6EFD" stroke-width="1.6" stroke-linecap="round"/></g></svg>`;

export const dynamic = "force-static";

export function GET() {
  return new Response(icon, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
