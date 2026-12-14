import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Cookie Consent for Healthcare Websites and Tracking Pixels (2027)',
  description:
    'Is your healthcare site tracking patients without consent? Add a free cookie banner to clinic, telehealth and patient portal sites so tracking waits for a choice. A banner alone does not make a site HIPAA compliant.',
  keywords:
    'cookie consent healthcare, hipaa cookie consent, healthcare website compliance, medical privacy cookies, telemedicine gdpr, patient portal consent, hipaa cookie banner, healthcare cookie banner, free hipaa cookie consent, telehealth cookie compliance',
  alternates: {
    canonical: '/solutions/healthcare',
  },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Cookie Consent for Healthcare Websites and Tracking Pixels (2027)',
    description:
      'A free cookie banner for clinics, telehealth and patient portals, so tracking waits for a choice. Set up in 5 minutes, no code needed.',
    type: 'article',
  },
}

export default function HealthcareLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
