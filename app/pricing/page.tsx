import { Button } from '@/components/ui/button'
import { Check, Zap, Crown, Star, Shield, Map, ArrowRight, Clock } from 'lucide-react'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { InnerHero } from '@/components/integrations/inner-hero'
import { Pill } from '@/components/integrations/pill'
import Link from 'next/link'
import { NewPricingPage } from '@/components/pricing/new-pricing-page'
import { newPricingOn } from '@/lib/plan-settings'
import { BANNER_KB } from '@/lib/banner-size'

const FREE_FEATURES = [
  'GDPR, PIPEDA & CCPA modes',
  '1 Cookie Banner (install on your site)',
  '7 Standard Layouts',
  'Paste the snippet in about 5 minutes',
  'Free privacy policy generator (copy & download)',
  'Community Support',
  '"Powered by" Branding',
]

const PRO_FEATURES = [
  '14 Layouts Including Modal & Slide-In',
  'Remove "Powered by" Branding',
  'Unlimited Banners',
  'Save & host privacy policies (custom URL)',
  'English & French privacy policies',
  'GA4 Analytics Integration',
  'Analytics Dashboard & Insights',
  'Upload Your Logo & Images',
  'Geo rules (including Quebec Law 25)',
  'Invite Unlimited Team Members',
  'Priority Email Support',
]

const ANNUAL_FEATURES = [
  'Everything in Pro',
  'Consent logs for access requests',
  'Privacy policy version history',
  'New features we ship while subscribed',
]

function FeatureList({ items, strong }: { items: string[]; strong?: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((feature) => (
        <li key={feature} className={`flex items-start gap-3 text-sm ${strong ? 'font-medium' : ''}`}>
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{feature}</span>
        </li>
      ))}
    </ul>
  )
}

function PlanHead({
  pill,
  icon,
  title,
  price,
  unit,
  blurb,
  highlight,
}: {
  pill?: React.ReactNode
  icon: React.ReactNode
  title: string
  price: string
  unit: string
  blurb: string
  highlight?: boolean
}) {
  return (
    <div>
      <div className="flex h-10 items-start justify-between">
        <span
          className={`inline-flex h-10 w-10 items-center justify-center rounded-md ${
            highlight ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'
          }`}
        >
          {icon}
        </span>
        {pill}
      </div>
      <h2 className="mt-5 text-xl font-medium text-foreground">{title}</h2>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-heading text-5xl font-medium leading-none tracking-[-0.015em] text-foreground">{price}</span>
        <span className="text-sm text-muted-foreground">{unit}</span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{blurb}</p>
    </div>
  )
}

export default function PricingPage() {
  if (newPricingOn()) return <NewPricingPage />

  // Developer-defined schema — not user input
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Cookie Banner Generator",
    "description": "Cookie banner generator with modes for PIPEDA, Quebec Law 25, GDPR, and CCPA. A banner does not make a site legally compliant. Not a Google-certified CMP.",
    // Google Merchant listings require image and expect brand to be a Brand.
    "image": "https://www.cookie-banner.ca/opengraph-image",
    "brand": { "@type": "Brand", "name": "Cookie-Banner.ca" },
    "offers": [
      { "@type": "Offer", "name": "Free Plan", "price": "0", "priceCurrency": "USD", "availability": "https://schema.org/InStock" },
      { "@type": "Offer", "name": "Pro (One-Time)", "price": "99", "priceCurrency": "USD", "availability": "https://schema.org/InStock" },
      { "@type": "Offer", "name": "Pro (Annual)", "price": "99", "priceCurrency": "USD", "availability": "https://schema.org/InStock" },
    ],
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Product structured data for Google rich results — developer-controlled schema */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />
      <Header />

      <InnerHero
        title="Simple, Transparent Pricing"
        sub="Start free. Upgrade when you need more than one banner."
      >
        <p className="mt-3 text-sm text-muted-foreground">All prices in US dollars (USD).</p>
      </InnerHero>

      <div className="mx-auto max-w-6xl px-5 pb-20 md:px-8 md:pb-28">
        {/* Pricing Cards */}
        <div className="mb-16 grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
          {/* Free */}
          <article className="flex flex-col rounded-lg border border-border bg-card p-6 shadow-sm">
            <PlanHead
              icon={<Zap className="h-5 w-5" aria-hidden="true" />}
              title="Free"
              price="$0"
              unit="USD"
              blurb="Build your first banner free"
            />
            <div className="mt-6 flex-1">
              <FeatureList items={FREE_FEATURES} />
            </div>
            <Button variant="outline" size="lg" className="mt-6 w-full" asChild>
              <Link href="/builder">Start free</Link>
            </Button>
          </article>

          {/* Pro One-Time */}
          <article className="flex flex-col rounded-lg border border-border bg-card p-6 shadow-sm">
            <PlanHead
              pill={<Pill>One-time payment</Pill>}
              icon={<Crown className="h-5 w-5" aria-hidden="true" />}
              title="Pro"
              price="$99"
              unit="USD once"
              blurb="Pay once, keep today's Pro features"
            />
            <div className="mt-6 flex-1">
              <FeatureList items={PRO_FEATURES} />
            </div>
            <Link
              href="/roadmap"
              className="mt-6 flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2.5 text-xs transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex items-center gap-2 text-muted-foreground">
                <Map className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                See what you&apos;re missing on the roadmap
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Button size="lg" className="mt-3 w-full" asChild>
              <Link href="/upgrade?billing=one_time">Buy Pro for $99 USD</Link>
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">Security patches included forever.</p>
          </article>

          {/* Pro Annual */}
          <article className="flex flex-col rounded-lg border border-primary bg-card p-6 shadow-md ring-2 ring-primary/30">
            <PlanHead
              highlight
              pill={<Pill variant="primary">Recommended</Pill>}
              icon={<Star className="h-5 w-5" aria-hidden="true" />}
              title="Pro Annual"
              price="$99"
              unit="USD/year"
              blurb="Consent logs and new features while subscribed"
            />
            <div className="mt-6 flex-1 space-y-6">
              <FeatureList items={ANNUAL_FEATURES} strong />

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-card px-3 text-xs font-medium text-primary">Plus what we&apos;re building next</span>
                </div>
              </div>

              <ul className="space-y-3">
                {['Auto cookie categorization', 'A/B testing for banner copy', 'Google-certified CMP'].map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm text-muted-foreground">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Not shipped: {feature}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/roadmap"
              className="mt-6 flex items-center justify-between gap-2 rounded-md border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex items-center gap-2 text-muted-foreground">
                <Map className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                See everything coming on the roadmap
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            </Link>
            <Button size="lg" className="mt-3 w-full" asChild>
              <Link href="/upgrade?billing=annual">Upgrade to Pro Annual</Link>
            </Button>
          </article>
        </div>

        {/* Enterprise */}
        <div className="mb-16 rounded-3xl bg-[#0f2a31] p-8 text-white">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div className="flex items-center gap-4">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/10 text-[#8fd6e0]">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-medium text-white">Enterprise</h2>
                <p className="text-sm text-white/75">For larger teams that need custom terms and setup</p>
              </div>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {[
                'Everything in Pro',
                'A named support contact',
                'Help with setup',
                'Support agreement on request',
                'Annual Support Agreement',
              ].map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm text-white/90">
                  <Check className="h-4 w-4 shrink-0 text-[#8fd6e0]" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <a
              href="mailto:sales@cookie-banner.ca"
              className="inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-[15px] font-medium text-[#0f2a31] transition-[background-color,transform] duration-150 hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:active:scale-[0.97]"
            >
              Contact Sales
            </a>
          </div>
        </div>

        {/* Value Proposition */}
        <div className="mb-16">
          <h2 className="mb-8 text-center text-3xl font-medium">Why Choose Cookie Banner?</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['No Monthly Fees', 'Many competitors charge $9-19 a month. Pro one-time is $99, so over two years you could save $200 or more.'],
              ['Modes for Each Law', 'Modes for GDPR, PIPEDA and CCPA. Quebec Law 25 is a Pro geo rule you set up yourself.'],
              [`About ${BANNER_KB} KB gzipped`, `A standard banner is about ${BANNER_KB} KB gzipped and loads from an async script tag. It does not block HTML parsing.`],
            ].map(([h, d]) => (
              <div key={h} className="wash-pastel rounded-lg border border-border p-6">
                <h3 className="mb-2 font-medium text-foreground">{h}</h3>
                <p className="text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-medium mb-8 text-center">Frequently Asked Questions</h2>
          <div className="space-y-6">
            <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
              <h3 className="font-medium mb-2 text-foreground">What currency are prices in?</h3>
              <p className="text-sm text-muted-foreground">
                All prices are in US dollars (USD). We're a Canadian company but we bill in USD. If you pay with a Canadian card, your bank converts the charge to CAD.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
              <h3 className="font-medium mb-2 text-foreground">What&apos;s the difference between one-time and annual?</h3>
              <p className="text-sm text-muted-foreground">
                Both plans include unlimited banners, team members, analytics and geo rules. Consent logs are on the annual plan ($99/year), which also includes every new feature we release while you're subscribed. The one-time plan ($99 once) keeps the Pro features available today, plus security patches. New features need the annual plan.{' '}
                <Link href="/roadmap" className="text-primary underline underline-offset-2">
                  See the product roadmap
                </Link>{' '}
                for what&apos;s shipping next.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
              <h3 className="font-medium mb-2 text-foreground">What happens if I cancel my annual plan?</h3>
              <p className="text-sm text-muted-foreground">
                You keep access to all features through the end of your paid period. After that, you keep the Pro features you had when you cancelled, the same as a one-time purchase.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
              <h3 className="font-medium mb-2 text-foreground">Is there a money-back guarantee?</h3>
              <p className="text-sm text-muted-foreground">
                Yes. Both plans have a 30-day refund. If it isn't working for you, email us and we'll refund you.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
              <h3 className="font-medium mb-2 text-foreground">Can I switch from one-time to annual later?</h3>
              <p className="text-sm text-muted-foreground">
                Yes. One-time Pro customers pay $49 a year instead of $99 when they move to annual.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
              <h3 className="font-medium mb-2 text-foreground">Is there a free trial?</h3>
              <p className="text-sm text-muted-foreground">
                No, but the free plan works as one. Build a banner, install it on your site, and upgrade when you need more.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
              <h3 className="font-medium mb-2 text-foreground">Is the privacy policy generator free?</h3>
              <p className="text-sm text-muted-foreground">
                Yes. Anyone can generate, copy, and download a privacy policy in English or French for free at{' '}
                <Link href="/tools/privacy-policy" className="text-primary underline underline-offset-2">
                  /tools/privacy-policy
                </Link>
                . Pro lets you save to your dashboard, custom hosted URLs (cookie-banner.ca/p/your-brand/privacy-policy), and publishing. Pro Annual adds version history.
              </p>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  )
}
