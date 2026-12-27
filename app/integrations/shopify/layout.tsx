import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Shopify Cookie Banner — No App, $99 One-Time (2027)',
  description:
    'Add a cookie banner to Shopify without an app. One script tag in theme.liquid, about 28 KB gzipped, no monthly fees — just $99 one-time. Faster & cheaper than Cookiebot.',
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
    title: 'Shopify Cookie Banner — No App, $99 One-Time (2027)',
    description:
      'Add a cookie banner to Shopify without an app. One script tag in theme.liquid, about 28 KB gzipped, $99 one-time. Faster than Cookiebot.',
    type: 'article',
    url: '/integrations/shopify',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Shopify Cookie Banner — No App, $99 One-Time (2027)',
    description:
      'Add a cookie banner to Shopify without an app. One script tag in theme.liquid, about 28 KB gzipped. No monthly fees.',
  },
}

export default function ShopifyIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
