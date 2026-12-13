import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'OneTrust Alternative: Cookie Consent Free or $99 Once',
  description: 'OneTrust is built and priced for large enterprises. Cookie-Banner.ca gives small and mid-size sites a cookie banner for GDPR, CCPA and PIPEDA, free or $99 once for Pro. Compare features side by side.',
  keywords: 'onetrust alternative, onetrust alternatives, onetrust pricing, onetrust cost, onetrust competitor, onetrust vs cookiebot, onetrust cookie consent, onetrust free alternative, onetrust replacement, enterprise cookie consent, onetrust small business, onetrust too expensive, cheap onetrust alternative, onetrust cookie banner, onetrust GDPR, cookie consent platform comparison, onetrust vs cookie banner',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'OneTrust Alternative: Cookie Consent Free or $99 Once',
    description: 'OneTrust is built for large enterprises. Cookie-Banner.ca is a cookie banner for small and mid-size sites, free or $99 once. Compare features side by side.',
    type: 'article',
  },
  alternates: {
    canonical: '/compare/onetrust-alternative',
  },
}

export default function OneTrustAlternativeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
