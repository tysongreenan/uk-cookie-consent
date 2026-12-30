import { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { InnerHero } from '@/components/integrations/inner-hero'
import { StructuredData } from '@/components/seo/structured-data'
import { BreadcrumbSchema } from '@/components/seo/breadcrumb-schema'
import { SectionHead } from '@/components/landing/v2/section-head'
import { A11yShowcase } from '@/components/accessibility/a11y-showcase'
import { LiveA11yMenu, TryMenuButton } from '@/components/accessibility/live-a11y-menu'
import { a11yWidgetUrl, resolveA11yRuntimeConfig } from '@/lib/accessibility/config'
import { A11Y_DEMO_BANNER } from '@/lib/accessibility/demo-config'
import { A11Y_OWNER_DISCLAIMER } from '@/lib/accessibility/copy'
import { A11Y_TRANSLATIONS, type A11yProfileId, type A11yStrings } from '@/lib/accessibility/translations'
import { byPricing, FULL_PRO } from '@/lib/pricing-words'

const PAGE_URL = 'https://www.cookie-banner.ca/features/accessibility-widget'
const TITLE = 'Free Accessibility Widget for Websites | Cookie Banner'
const DESCRIPTION =
  'Free accessibility widget for any website. Bigger text, contrast, stop animations and read aloud. Loads with your cookie banner on WordPress, Shopify and more.'
const SHARE_TITLE = 'Free Accessibility Widget for Your Website'
const SHARE_DESCRIPTION = 'Bigger text, contrast, stop animations and read aloud, in the same script as your cookie banner.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    'accessibility widget',
    'free accessibility widget',
    'accessibility widget for website',
    'accessibility widget wordpress',
    'accessibility widget shopify',
    'accessibility menu',
    'accessibility toolbar for website',
    'accessibility overlay',
  ],
  alternates: { canonical: PAGE_URL },
  // Setting openGraph here replaces the root one, so url and type are repeated.
  // The image comes from ./opengraph-image.tsx.
  openGraph: {
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    url: PAGE_URL,
    siteName: 'Cookie Banner',
    type: 'website',
    locale: 'en_CA',
  },
  twitter: {
    card: 'summary_large_image',
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
  },
}

const en = A11Y_TRANSLATIONS.en

const PROFILES: A11yProfileId[] = ['seizureSafe', 'visuallyImpaired', 'adhd', 'cognitive', 'motorImpaired', 'readAloud']

type StringKey = { [K in keyof A11yStrings]: A11yStrings[K] extends string ? K : never }[keyof A11yStrings]

const GROUPS: Array<{ title: StringKey; keys: StringKey[] }> = [
  { title: 'sectionContent', keys: ['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'dyslexiaFont', 'highlightLinks', 'highlightTitles'] },
  { title: 'sectionVisual', keys: ['readAloud', 'superFocus', 'readingGuide', 'bigCursor', 'pageStructure'] },
  { title: 'sectionColor', keys: ['monochrome', 'lowSaturation', 'highSaturation', 'highContrast', 'lightContrast', 'darkContrast'] },
  { title: 'sectionTools', keys: ['stopAnimations', 'hideImages', 'imageTooltips', 'muteSounds'] },
]

const PLATFORMS = [
  { name: 'WordPress', href: '/integrations/wordpress' },
  { name: 'Shopify', href: '/integrations/shopify' },
  { name: 'Squarespace', href: '/integrations/squarespace' },
  { name: 'Wix', href: '/integrations/wix' },
]

const POINTS = [
  { title: 'Remembers each visitor', body: 'Settings follow the visitor from page to page on your site. Their choices are saved in their own browser. We only count how often each tool is used.' },
  { title: 'Nothing extra to install', body: 'Turn it on in the Accessibility tab of the banner builder. The banner script you already pasted loads it.' },
  { title: 'Light on your pages', body: 'It loads after the banner, so it never holds up consent. Extra styles and the dyslexia font only download when a visitor turns something on.' },
  { title: 'English and French', body: 'The menu follows your banner’s language, including French for Quebec visitors when you use a geo rule.' },
  { title: 'Stops motion properly', body: 'Stop Animations ends fade-ins on their final frame and pauses loops, so content stays visible instead of freezing half-drawn.' },
  { title: byPricing('Your colours on Pro Annual', 'Your colours on Pro'), body: `Free gets the full menu with the default look. ${FULL_PRO} pick colours, position and which tools show, and remove “Powered by”.` },
]

const FAQ = [
  {
    q: 'Is the accessibility widget free?',
    a: `Yes. Every plan, including free, gets every tool in the menu. ${FULL_PRO} can also change its colours, position and tools, add a keyboard shortcut, and remove the “Powered by” link.`,
  },
  {
    q: 'Will it make my website ADA, AODA or WCAG compliant?',
    a: A11Y_OWNER_DISCLAIMER,
  },
  {
    q: 'Is this an accessibility overlay?',
    a: 'It is a visitor menu, the kind often called an overlay. It does not scan or rewrite your code, and it does not fix accessibility problems in your pages. It gives visitors a few reading and display options on top of whatever they already use, such as their own browser zoom or screen reader.',
  },
  {
    q: 'Does the widget work on WordPress, Shopify, Squarespace and Wix?',
    a: 'Yes. It loads from the same script as your cookie banner, so it works anywhere the banner does. Add the banner the usual way for your platform, then turn on Accessibility in the builder.',
  },
  {
    q: 'Do I need a second script?',
    a: 'No. Switch it on in the banner builder under Accessibility. The cookie banner script loads the menu for you.',
  },
  {
    q: 'Does it slow down my site?',
    a: 'The menu is about 22 KB compressed and loads after the cookie banner. The extra styles and fonts for each tool only download when a visitor turns that tool on.',
  },
  {
    q: 'Does it remember a visitor’s settings?',
    a: 'Yes. Choices are saved in the visitor’s browser and applied on every page of your site, until they press Reset. Your www and non-www addresses count as separate sites, so pick one.',
  },
]

const SOFTWARE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Accessibility Widget by Cookie Banner',
  alternateName: 'Accessibility Menu',
  applicationCategory: 'WebApplication',
  operatingSystem: 'Web',
  url: PAGE_URL,
  description: DESCRIPTION,
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
  featureList: GROUPS.flatMap((g) => g.keys.map((k) => en[k])),
  publisher: { '@type': 'Organization', name: 'Cookie Banner', url: 'https://www.cookie-banner.ca' },
}

function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}

export default function AccessibilityWidgetPage() {
  // Same-origin assets so the live demo works on previews and localhost.
  const runtime = resolveA11yRuntimeConfig(A11Y_DEMO_BANNER, { customization: true, baseUrl: '' })

  return (
    <div className="min-h-screen bg-background">
      <StructuredData type="faq" data={FAQ.map(({ q, a }) => ({ question: q, answer: a }))} />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: '/' },
          { name: 'Features', url: '/features' },
          { name: 'Accessibility widget', url: '/features/accessibility-widget' },
        ]}
      />
      <JsonLd data={SOFTWARE_SCHEMA} />
      {runtime ? <LiveA11yMenu runtime={runtime} src={a11yWidgetUrl('')} /> : null}
      <Header />

      <main>
        <InnerHero
          eyebrow="Accessibility widget"
          title="A free accessibility widget, in the script you already have"
          sub="Our Accessibility Menu lets visitors enlarge text, raise contrast, stop animations, or have the page read aloud. It comes with your cookie banner on every plan, including free."
        >
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/builder">
                Build my banner free
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <TryMenuButton />
          </div>
        </InnerHero>

        <section className="py-16 md:py-24" aria-labelledby="profiles-heading">
          <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 md:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
            <div>
              <h2 id="profiles-heading" className="text-balance text-4xl font-medium leading-[1.06] tracking-[-0.015em] text-foreground sm:text-5xl">
                One tap for common needs
              </h2>
              <p className="mt-4 max-w-[56ch] text-pretty text-lg leading-relaxed text-muted-foreground">
                Profiles switch on a set of tools at once. Visitors can still change any single setting after.
              </p>
              <ul className="mt-8 space-y-4">
                {PROFILES.map((id) => (
                  <li key={id} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block font-medium text-foreground">{en.profiles[id].name}</span>
                      <span className="block text-[15px] text-muted-foreground">{en.profiles[id].description}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <A11yShowcase />
          </div>
        </section>

        <section className="border-t border-border py-16 md:py-24">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <SectionHead title="Everything in the accessibility widget" lede="Each tool is one switch. Visitors can combine them, and Reset puts the page back." />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {GROUPS.map((g) => (
                <div key={g.title} className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="font-medium text-foreground">{en[g.title]}</h3>
                  <ul className="mt-4 space-y-2 text-[15px] text-muted-foreground">
                    {g.keys.map((k) => (
                      <li key={k}>{en[k]}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <div className="rounded-3xl wash-pastel p-6 sm:p-10 lg:p-14">
              <SectionHead align="left" title="Built for real websites" />
              <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {POINTS.map((p) => (
                  <div key={p.title}>
                    <dt className="font-medium text-foreground">{p.title}</dt>
                    <dd className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{p.body}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section className="border-t border-border py-16 md:py-24" aria-labelledby="platforms-heading">
          <div className="mx-auto max-w-3xl px-5 md:px-8">
            <h2 id="platforms-heading" className="text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-4xl">
              Add the widget to WordPress, Shopify, Squarespace or Wix
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              There is no separate plugin or app. The accessibility widget loads from your cookie banner script, so you install the banner once and switch the widget on in the builder. Follow the guide for your platform:
            </p>
            <ul className="mt-6 flex flex-wrap gap-3">
              {PLATFORMS.map((p) => (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    className="inline-flex items-center rounded-full border border-border bg-card px-4 py-2 text-[15px] font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {p.name} setup
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[15px] leading-relaxed text-muted-foreground">
              On any other site, paste the one script tag into your page&rsquo;s head.
            </p>
          </div>
        </section>

        <section className="py-16 md:py-24" aria-labelledby="limits-heading">
          <div className="mx-auto max-w-3xl px-5 md:px-8">
            <h2 id="limits-heading" className="text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-4xl">
              What an accessibility widget can&rsquo;t do
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{A11Y_OWNER_DISCLAIMER}</p>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              No widget or overlay can do that for you. Treat it as an extra for visitors, alongside alt text on images, labels on form fields and readable colours in your design.
            </p>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              If you are in Ontario, the province&rsquo;s guide on{' '}
              <a
                href="https://www.ontario.ca/page/how-make-websites-accessible"
                className="font-medium text-primary underline-offset-4 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                how to make websites accessible
              </a>{' '}
              explains what the AODA asks of your site.
            </p>
          </div>
        </section>

        <section className="border-t border-border py-16 md:py-24" aria-labelledby="faq-heading">
          <div className="mx-auto max-w-3xl px-5 md:px-8">
            <h2 id="faq-heading" className="mb-8 text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-4xl">
              Accessibility widget questions
            </h2>
            <div className="divide-y divide-border border-y border-border">
              {FAQ.map(({ q, a }) => (
                <details key={q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center gap-3 text-lg font-medium text-foreground [&::-webkit-details-marker]:hidden">
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-primary transition-transform group-open:rotate-90 motion-reduce:transition-none rtl:-scale-x-100"
                      aria-hidden="true"
                    />
                    {q}
                  </summary>
                  <p className="mt-3 pl-7 text-[15px] leading-relaxed text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
            <p className="mt-10">
              <Link href="/builder" className="inline-flex items-center font-medium text-primary underline-offset-4 hover:underline">
                Build your banner and turn the widget on
                <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
