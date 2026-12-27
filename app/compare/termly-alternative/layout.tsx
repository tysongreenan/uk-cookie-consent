import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Best Termly Alternatives 2026: Cookie Consent for $99',
  description: 'Compare Termly alternatives for cookie consent. Termly charges $10-35/mo and bundles legal docs you may not need. Cookie-Banner.ca offers focused cookie consent with GDPR, CCPA, and PIPEDA compliance for free or $99 one-time.',
  keywords: 'termly alternative, termly alternatives, termly pricing, termly cookie consent, termly vs, termly competitor, termly free alternative, best termly alternative, termly cost, termly review 2026, termly vs cookie banner',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Best Termly Alternatives 2026: Cookie Consent for $99',
    description: 'Compare Termly alternatives. Termly charges $10-35/mo for bundled legal tools. Cookie-Banner.ca focuses on cookie consent at $99 one-time.',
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
