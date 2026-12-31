import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, NOW } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: byPricing('Pricing — Free Plan + $99 One-Time Pro', `Pricing — Free Plan, Paid From ${NOW.starterUsd} a Year`),
  description: `Cookie-Banner.ca pricing: ${byPricing('Free plan forever or $99 one-time Pro. No monthly fees.', `Start free with ${NOW.freeViews}. Paid plans are ${NOW.starterUsd} to ${NOW.maxUsd} a year, or pay by the month.`)} Compare with Cookiebot ($108-$2,388/yr) and CookieYes ($120+/yr).`,
  keywords: 'cookie banner pricing, cookie consent pricing, cookiebot pricing, free cookie banner, cookie banner cost, cookie consent cost, cheap cookie banner',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: byPricing('Pricing — Free Plan + $99 One-Time Pro', `Pricing — Free Plan, Paid From ${NOW.starterUsd} a Year`),
    description: `${byPricing('Free plan forever or $99 one-time Pro. No monthly fees.', `Start free with ${NOW.freeViews}. Paid plans are ${NOW.starterUsd} to ${NOW.maxUsd} a year, or pay by the month.`)} Compare with Cookiebot and CookieYes.`,
    type: 'website',
  },
  alternates: {
    canonical: '/pricing',
  },
}

export default function PricingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
