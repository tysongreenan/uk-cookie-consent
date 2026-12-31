import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, NOW } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: 'Best CookieYes Alternatives 2026 vs Cookiebot (Free Options)',
  description: `Looking for CookieYes alternatives? CookieYes costs $10-$49/mo with a 100-page free tier. Compare CookieYes vs Cookiebot pricing and features. Cookie-Banner.ca is ${byPricing('free with unlimited pages or $99 one-time.', `free for ${NOW.freeViews}, or from ${NOW.starter}.`)}`,
  keywords: 'cookieyes alternative, cookieyes alternatives, cookieyes pricing, cookieyes vs cookiebot, cookieyes vs, cookieyes free alternative, best cookieyes alternative, cookieyes cost, cookieyes competitor, free cookieyes alternative, cookieyes alternative free, cookieyes vs cookie banner, cookieyes review 2026',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Best CookieYes Alternatives 2026 vs Cookiebot (Free Options)',
    description: `Compare CookieYes alternatives: CookieYes vs Cookiebot pricing, features, and free options. Cookie-Banner.ca is ${byPricing('free or $99 one-time.', `free, or from ${NOW.starter}.`)}`,
    type: 'article',
  },
  alternates: {
    canonical: '/compare/cookieyes-alternative',
  },
}

export default function CookieYesAlternativeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
