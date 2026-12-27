import { Metadata } from 'next'
import Link from 'next/link'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { InnerHero } from '@/components/integrations/inner-hero'
import {
  Accessibility,
  ArrowRight,
  CheckCircle2,
  Globe2,
  Scale,
  Shield,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Cookie Banner Features — Compliance, Languages & Verification (2027)',
  description:
    'Explore Cookie Banner features: multi-law compliance, multi-language banners, verification tools, and everything included free or with Pro.',
  alternates: {
    canonical: 'https://www.cookie-banner.ca/features',
  },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Cookie Banner Features (2027)',
    description:
      'Compliance, languages, verification, and more — free plan available, Pro for unlimited banners and hosted privacy policies.',
    type: 'website',
  },
}

const FEATURES = [
  {
    href: '/features/will-this-keep-me-compliant',
    title: 'Will This Keep Me Compliant?',
    description: 'What the banner can and can\'t do for GDPR, PIPEDA, CCPA and Law 25.',
    icon: Shield,
  },
  {
    href: '/features/privacy-laws',
    title: 'What Privacy Laws Are Covered?',
    description: 'Jurisdictions and legal frameworks baked into the product.',
    icon: Scale,
  },
  {
    href: '/features/how-it-works',
    title: 'How Do I Know It’s Working?',
    description: 'Verify cookie blocking, consent logs, and banner behavior.',
    icon: Wrench,
  },
  {
    href: '/features/what-you-get',
    title: 'What Else Do I Get?',
    description: 'Layouts, branding, platforms, and Pro extras at a glance.',
    icon: Sparkles,
  },
  {
    href: '/features/multi-language',
    title: 'Multi-Language Banners',
    description: 'English, French, and more for Canada and global audiences.',
    icon: Globe2,
  },
  {
    href: '/features/accessibility-widget',
    title: 'Accessibility Widget',
    description: 'A free accessibility widget that lets visitors enlarge text, raise contrast and stop animations.',
    icon: Accessibility,
  },
]

export default function FeaturesHubPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <InnerHero
          eyebrow="Features"
          title="Everything you need for cookie consent"
          sub="What the banner does, in plain language. The free plan includes one banner. Pro removes that limit and adds hosted privacy policies."
          primary={{ label: 'Build free banner', href: '/builder', icon: <ArrowRight className="ml-2 h-4 w-4" /> }}
          secondary={{ label: 'See pricing', href: '/pricing' }}
        />

        <section className="py-20 md:py-28">
          <div className="container mx-auto max-w-5xl px-4">
            <div className="grid gap-5 sm:grid-cols-2">
              {FEATURES.map((f) => (
                <Link key={f.href} href={f.href} className="group block h-full">
                  <Card className="h-full transition-shadow group-hover:shadow-md">
                    <CardHeader>
                      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <f.icon className="h-5 w-5" />
                      </div>
                      <CardTitle className="text-xl group-hover:text-primary transition-colors">
                        {f.title}
                      </CardTitle>
                      <CardDescription className="text-base">{f.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <span className="inline-flex items-center text-sm font-medium text-primary">
                        Read more
                        <ArrowRight className="ml-1 h-4 w-4" />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>

            <div className="mt-12 rounded-lg border border-border bg-muted/40 p-6 sm:p-8">
              <h2 className="text-lg font-medium mb-3 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" />
                Related tools
              </h2>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <li>
                  <Link href="/tools/cookie-scanner" className="hover:text-foreground underline-offset-2 hover:underline">
                    Cookie scanner
                  </Link>
                </li>
                <li>
                  <Link href="/tools/privacy-policy" className="hover:text-foreground underline-offset-2 hover:underline">
                    Privacy policy generator
                  </Link>
                </li>
                <li>
                  <Link href="/law-25-cookie-banner" className="hover:text-foreground underline-offset-2 hover:underline">
                    Law 25 banner
                  </Link>
                </li>
                <li>
                  <Link href="/locations/canada" className="hover:text-foreground underline-offset-2 hover:underline">
                    Canada / PIPEDA
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
