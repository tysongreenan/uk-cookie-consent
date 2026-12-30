import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, NOW } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: `Best Termly Alternatives 2026: ${byPricing('Cookie Consent for $99', `Cookie Consent From ${NOW.starterUsd} a Year`)}`,
  description: byPricing(`Compare Termly alternatives for cookie consent. Termly charges $10-35/mo and bundles legal docs you may not need. Cookie-Banner.ca offers focused cookie consent with GDPR, CCPA, and PIPEDA compliance for ${byPricing('free or $99 one-time.', `free, or from ${NOW.starter}.`)}`, `Compare Termly alternatives for cookie consent. Termly charges $10-35/mo and bundles legal docs you may not need. Cookie-Banner.ca offers focused cookie consent with GDPR, CCPA, and PIPEDA modes for ${byPricing('free or $99 one-time.', `free, or from ${NOW.starter}.`)}`),
  keywords: 'termly alternative, termly alternatives, termly pricing, termly cookie consent, termly vs, termly competitor, termly free alternative, best termly alternative, termly cost, termly review 2026, termly vs cookie banner',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: `Best Termly Alternatives 2026: ${byPricing('Cookie Consent for $99', `Cookie Consent From ${NOW.starterUsd} a Year`)}`,
    description: `Compare Termly alternatives. Termly charges $10-35/mo for bundled legal tools. Cookie-Banner.ca focuses on cookie consent ${byPricing('at $99 one-time.', `from ${NOW.starter}.`)}`,
    type: 'article',
  },
  alternates: {
    canonical: '/compare/termly-alternative',
  },
}

export default function TermlyAlternativeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
