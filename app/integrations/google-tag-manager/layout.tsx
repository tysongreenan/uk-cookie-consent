import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: 'Google Tag Manager Cookie Consent: Free Setup',
  description: byPricing('Set up GTM cookie consent with Consent Mode v2 in under 5 minutes. Control tag firing, manage consent events, and stay GDPR compliant. Free plan available.', 'Set up GTM cookie consent with Consent Mode v2 in under 5 minutes. Hold tags until visitors choose and manage consent events. Free plan available.'),
  keywords: 'google tag manager cookie consent, gtm cookie consent, cookie banner google tag manager, gtm consent mode v2, google tag manager cookies, google tag manager gdpr, gtm set cookie, consent manager google tag manager, gtm cookies, cookie consent gtm tutorial',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Google Tag Manager Cookie Consent: Free Setup',
    description: byPricing('Set up GTM cookie consent with Consent Mode v2 in under 5 minutes. Control tag firing and stay GDPR compliant.', 'Set up GTM cookie consent with Consent Mode v2 in under 5 minutes. Hold tags until visitors choose.'),
    type: 'article',
  },
  alternates: {
    canonical: '/integrations/google-tag-manager',
  },
}

export default function GTMIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
