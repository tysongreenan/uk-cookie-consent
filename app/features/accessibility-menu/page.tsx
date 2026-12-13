import { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { InnerHero } from '@/components/integrations/inner-hero'
import { StructuredData } from '@/components/seo/structured-data'
import { SectionHead } from '@/components/landing/v2/section-head'
import { A11yShowcase } from '@/components/accessibility/a11y-showcase'
import { LiveA11yMenu, TryMenuButton } from '@/components/accessibility/live-a11y-menu'
import { a11yWidgetUrl, resolveA11yRuntimeConfig } from '@/lib/accessibility/config'
import { A11Y_DEMO_BANNER } from '@/lib/accessibility/demo-config'
import { A11Y_OWNER_DISCLAIMER } from '@/lib/accessibility/copy'
import { A11Y_TRANSLATIONS, type A11yProfileId, type A11yStrings } from '@/lib/accessibility/translations'

export const metadata: Metadata = {
  title: 'Free Accessibility Menu for Your Website | Cookie Banner',
  description:
    'A free accessibility menu that ships with your cookie banner. Visitors can enlarge text, raise contrast, stop animations and have the page read aloud. One script, every plan.',
  keywords: [
    'accessibility menu',
    'accessibility widget',
    'free accessibility widget',
    'website accessibility menu',
    'accessibility toolbar',
    'accessibility widget for website',
    'dyslexia font widget',
    'stop animations accessibility',
  ],
  alternates: { canonical: 'https://www.cookie-banner.ca/features/accessibility-menu' },
  openGraph: {
    title: 'Free Accessibility Menu for Your Website',
    description: 'Bigger text, contrast, stop animations and read aloud, in the same script as your cookie banner.',
    type: 'website',
    locale: 'en_CA',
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

const POINTS = [
  { title: 'Remembers each visitor', body: 'Settings follow the visitor from page to page on your site. Their choices are saved in their own browser. We only count how often each tool is used.' },
  { title: 'Nothing extra to install', body: 'Turn it on in the Accessibility tab of the banner builder. The banner script you already pasted loads it.' },
  { title: 'Light on your pages', body: 'It loads after the banner, so it never holds up consent. Extra styles and the dyslexia font only download when a visitor turns something on.' },
  { title: 'English and French', body: 'The menu follows your banner’s language, including French for Quebec visitors when you use a geo rule.' },
  { title: 'Stops motion properly', body: 'Stop Animations ends fade-ins on their final frame and pauses loops, so content stays visible instead of freezing half-drawn.' },
  { title: 'Your colours on Pro Annual', body: 'Free gets the full menu with the default look. Pro Annual and Enterprise pick colours, position and which tools show, and remove “Powered by”.' },
]

const FAQ = [
  {
    q: 'Is the accessibility menu free?',
    a: 'Yes. Every plan, including free, gets every tool in the menu. Pro Annual and Enterprise can also change its colours, position and tools, add a keyboard shortcut, and remove the “Powered by” link.',
  },
  {
    q: 'Will it make my website ADA, AODA or WCAG compliant?',
    a: A11Y_OWNER_DISCLAIMER,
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

export default function AccessibilityMenuPage() {
  // Same-origin assets so the live demo works on previews and localhost.
  const runtime = resolveA11yRuntimeConfig(A11Y_DEMO_BANNER, { customization: true, baseUrl: '' })

  return (
    <div className="min-h-screen bg-background">
      <StructuredData type="faq" data={FAQ.map(({ q, a }) => ({ question: q, answer: a }))} />
      {runtime ? <LiveA11yMenu runtime={runtime} src={a11yWidgetUrl('')} /> : null}
      <Header />

      <main>
        <InnerHero
          eyebrow="Accessibility menu"
          title="A free accessibility menu, in the script you already have"
          sub="Visitors can enlarge text, raise contrast, stop animations, or have the page read aloud. It comes with your cookie banner on every plan, including free."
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
            <SectionHead title="Everything in the menu" lede="Each tool is one switch. Visitors can combine them, and Reset puts the page back." />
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

        <section className="py-16 md:py-24" aria-labelledby="limits-heading">
          <div className="mx-auto max-w-3xl px-5 md:px-8">
            <h2 id="limits-heading" className="text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-4xl">
              What the menu does not do
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{A11Y_OWNER_DISCLAIMER}</p>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              Treat it as an extra for visitors, alongside alt text on images, labels on form fields and readable colours in your design.
            </p>
          </div>
        </section>

        <section className="border-t border-border py-16 md:py-24" aria-labelledby="faq-heading">
          <div className="mx-auto max-w-3xl px-5 md:px-8">
            <h2 id="faq-heading" className="mb-8 text-3xl font-medium tracking-[-0.015em] text-foreground sm:text-4xl">
              Questions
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
                Build your banner and turn the menu on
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
