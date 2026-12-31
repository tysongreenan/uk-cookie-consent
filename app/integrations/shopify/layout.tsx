import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, NOW } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: `Shopify Cookie Banner — ${byPricing('No App, $99 One-Time (2027)', `No App, From ${NOW.starterUsd} a Year (2027)`)}`,
  description:
    `Add a cookie banner to Shopify without an app. One script tag in theme.liquid, about ${BANNER_KB} KB gzipped, ${byPricing('no monthly fees — just $99 one-time.', `free to start, paid plans from ${NOW.starter}.`)} Faster & cheaper than Cookiebot.`,
  keywords: [
    'shopify cookie banner',
    'shopify cookie consent',
    'cookiebot shopify',
    'cookiebot shopify integration',
    'shopify gdpr compliance',
    'do i need a cookie banner on shopify',
    'shopify cookie consent app alternative',
    'shopify cookie policy',
    'shopify privacy compliance',
    'shopify cookie banner no app',
    'shopify cookie banner alternative',
  ],
  alternates: {
    canonical: '/integrations/shopify',
  },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: `Shopify Cookie Banner — ${byPricing('No App, $99 One-Time (2027)', `No App, From ${NOW.starterUsd} a Year (2027)`)}`,
    description:
      `Add a cookie banner to Shopify without an app. One script tag in theme.liquid, ${byPricing(`about ${BANNER_KB} KB gzipped, $99 one-time.`, `about ${BANNER_KB} KB gzipped, paid plans from ${NOW.starter}.`)} Faster than Cookiebot.`,
    type: 'article',
    url: '/integrations/shopify',
  },
  twitter: {
    card: 'summary_large_image',
    title: `Shopify Cookie Banner — ${byPricing('No App, $99 One-Time (2027)', `No App, From ${NOW.starterUsd} a Year (2027)`)}`,
    description:
      byPricing(`Add a cookie banner to Shopify without an app. One script tag in theme.liquid, about ${BANNER_KB} KB gzipped. No monthly fees.`, `Add a cookie banner to Shopify without an app. One script tag in theme.liquid, about ${BANNER_KB} KB gzipped. Free to start, paid plans optional.`),
  },
}

export default function ShopifyIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
