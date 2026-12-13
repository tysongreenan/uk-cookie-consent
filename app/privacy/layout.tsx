import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Privacy Manager — Cookie Banner Chrome Extension',
  description:
    'Set your cookie preferences once. Privacy Manager handles cookie banners as you browse.',
  robots: { index: false, follow: false },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Privacy Manager — Cookie Banner Chrome Extension',
    description: 'Set your cookie preferences once. Privacy Manager handles cookie banners as you browse.',
    type: 'website',
  },
  alternates: {
    canonical: '/privacy',
  },
}

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children
}
