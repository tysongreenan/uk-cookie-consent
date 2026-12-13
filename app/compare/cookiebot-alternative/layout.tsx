import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Cookiebot Alternative: Free Plan or $99 Once (2026)',
  description:
    "Drop Cookiebot's $9–$199/mo plans. Free PIPEDA banner for Canada, or $99 once. Law 25 geo-targeting on Pro. One script about 28 KB gzipped, about 5 minutes.",
  keywords: 'cookiebot alternative, cookiebot alternatives, alternatives to cookiebot, cookiebot pricing, cookiebot pricing 2026, cookiebot pricing plans, cookiebot cost, cookiebot vs complianz, cookieyes vs cookiebot, cookiebot vs cookieyes, cookiebot vs cookie banner, cookiebot shopify, cookiebot free, best cookiebot alternative 2026, cookiebot competitor, free cookiebot alternative, cookiebot alternative free, cookiebot alternative wordpress, cookiebot price, cookieyes alternatives, cookiebot preise, cookiebot kosten',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Cookiebot Alternative: Free Plan or $99 Once (2026)',
    description:
      "Drop Cookiebot's $9–$199/mo plans. Free PIPEDA banner for Canada, or $99 once. Law 25 geo-targeting on Pro. One script about 28 KB gzipped, about 5 minutes.",
    type: 'article',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cookiebot Alternative: Free Plan or $99 Once (2026)',
    description:
      "Drop Cookiebot's $9–$199/mo plans. Free PIPEDA banner for Canada, or $99 once. Law 25 geo-targeting on Pro. One script about 28 KB gzipped, about 5 minutes.",
  },
  alternates: {
    canonical: '/compare/cookiebot-alternative',
  },
}

export default function CookiebotAlternativeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
