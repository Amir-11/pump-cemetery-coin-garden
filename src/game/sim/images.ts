/** Hosts coin images are loaded from. Anything else falls back to a drawn emblem. */
const IMAGE_HOSTS = ["static.datapi.jup.ag", "cdn.dexscreener.com"];

export function isAllowedImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && IMAGE_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}

/** Keeps an image address only when it comes from a known coin-image host. */
export function safeImage(url: string | null | undefined): string | null {
  if (!url) return null;
  // DexScreener serves 800px artwork by default; a grave medallion needs far less.
  const small = url.replace(/width=\d+&height=\d+/, "width=128&height=128");
  return isAllowedImageUrl(small) ? small : null;
}

/** Same-origin address of a coin image, drawable on a canvas or a 3D surface. */
export function proxiedImage(url: string): string {
  return `/api/coin-image?u=${encodeURIComponent(url)}`;
}
