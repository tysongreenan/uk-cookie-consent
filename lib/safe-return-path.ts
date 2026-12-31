// Any origin would do: the value only has to stay on the one it was resolved against.
const ORIGIN = 'https://same-site.invalid'

/** The path to send someone back to, or `fallback` if `raw` is not a path on this site. */
export function safeReturnPath(raw: string | null | undefined, fallback: string): string {
  if (!raw || !raw.startsWith('/')) return fallback
  try {
    const url = new URL(raw, ORIGIN)
    // Dot segments can leave a path that starts "//", which a browser reads as another host.
    if (url.origin !== ORIGIN || url.pathname.startsWith('//')) return fallback
    return url.pathname + url.search + url.hash
  } catch {
    return fallback
  }
}
