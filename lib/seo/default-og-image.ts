/**
 * The site-wide share image (app/opengraph-image.tsx).
 *
 * Next.js replaces the whole `openGraph` object when a page sets its own, so a page
 * that sets `openGraph` without `images` shares with no picture. Spread this in.
 */
export const DEFAULT_OG_IMAGES = [
  { url: '/opengraph-image', width: 1200, height: 630, alt: 'Cookie Banner Generator' },
]
