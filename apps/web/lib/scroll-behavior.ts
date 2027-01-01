export function scrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  if (!window.matchMedia) return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}
