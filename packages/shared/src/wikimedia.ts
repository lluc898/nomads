const WIKIMEDIA_IMAGE_HOSTS = new Set([
  "upload.wikimedia.org",
  // Curated seed images use Wikimedia's thumb host; Commons API images use upload.
  "thumb.wikimedia.org",
]);

export function wikimediaThumbUrl(
  url: null | undefined,
  width?: number,
): null | undefined;
export function wikimediaThumbUrl(url: string, width?: number): string;
export function wikimediaThumbUrl(
  url: string | null | undefined,
  width = 960,
): string | null | undefined {
  if (!url || !Number.isSafeInteger(width) || width <= 0) return url;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (
    parsed.protocol !== "https:" ||
    !WIKIMEDIA_IMAGE_HOSTS.has(parsed.hostname)
  )
    return url;

  const path = parsed.pathname.split("/");
  if (path[1] !== "wikipedia") return url;

  if (path[3] === "thumb") {
    const lastIndex = path.length - 1;
    const rendition = /^(\d+)px-(.+)$/.exec(path[lastIndex] ?? "");
    if (!rendition || Number(rendition[1]) <= width) return url;
    path[lastIndex] = `${width}px-${rendition[2]}`;
    parsed.pathname = path.join("/");
    return parsed.toString();
  }

  const filename = path.at(-1);
  if (path.length < 6 || !filename || !/\.(?:jpe?g|png|webp)$/i.test(filename))
    return url;

  parsed.pathname = [
    ...path.slice(0, 3),
    "thumb",
    ...path.slice(3),
    `${width}px-${filename}`,
  ].join("/");
  return parsed.toString();
}
