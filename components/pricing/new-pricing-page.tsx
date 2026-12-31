import Link from 'next/link'
import type { ReactNode } from 'react'
import { LifeBuoy } from 'lucide-react'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { CARD_PLANS, VIEW_EXPLAINED } from '@/lib/plan-copy'
import {
  BUSINESS_SIZES, GRACE_DAYS, LOYALTY_YEARLY_USD, PLAN_ORDER, PLAN_SETTINGS, TOPUP_USD, WARN_AT,
  formatUsd, formatViews, includedViews, isBusiness, planLabelFor, trafficCheckFrom,
} from '@/lib/plan-settings'
import { PlanChooser } from './plan-chooser'
import { SupportForm } from './support-form'

const topup = formatUsd(TOPUP_USD)
const link = 'text-primary underline underline-offset-4'

const QUESTIONS: [string, ReactNode][] = [
  ['What is a view?', VIEW_EXPLAINED],
  ['What happens when I go over?', (
    <>
      We email you at {Math.round(WARN_AT * 100)}% and again when your views are used up. On Free, you then have {GRACE_DAYS} days to add
      views or move up. After that the banner stops until the 1st of the next month. While it is stopped, visitors aren&apos;t asked
      for consent, so your site may track them without it. On a paid plan your banner stays on, and we
      ask you to add views or move up.
    </>
  )],
  ['Do I get my views per month or per year?', (
    <>
      Pay by the year and you get one total for the year. {PLAN_SETTINGS.pro_annual.name} is {formatViews(PLAN_SETTINGS.pro_annual.monthlyViews)} a month, so {formatViews(includedViews('pro_annual'))} for
      the year, and you can use them in any month. A busy December is fine if the rest of the year is quieter. The total starts again when your plan
      renews. Free and monthly plans are by the month, and unused views don't carry over.
    </>
  )],
  ['What if I move up partway?', 'You pay the difference between the two plans for the rest of your month or year, and get the difference in views for the same time. We show both before you pay.'],
  [`What does ${topup} get me?`, (
    <>
      It depends on your plan:{' '}
      {PLAN_ORDER.filter((plan) => !isBusiness(plan)).map((plan) => `${formatViews(PLAN_SETTINGS[plan].topupViews)} views on ${PLAN_SETTINGS[plan].name}, `)}
      and on Business {BUSINESS_SIZES.map((plan) => formatViews(PLAN_SETTINGS[plan].topupViews)).join(' or ')}, depending on the size.
      It&apos;s one payment, not a subscription. The views are only used after the views in your plan, they don&apos;t expire, and you keep them if you change plan.
    </>
  )],
  ["I don't know my views. What should I pick?", "Pick your visitors a month at the top of this page and we'll suggest a plan."],
  ['Can I pay by the month?', `Yes, pick Monthly above the plans. Prices are in US dollars, before tax. We're a Canadian company, so if you pay with a Canadian card your bank converts it.`],
  ['Can I cancel?', <>Yes, any time from your account. You keep the plan until the month or year you paid for ends, then you go back to Free. Yearly plans have a full refund in the first 30 days after you start, but not when they renew. Free never needs a card.</>],
  ['I bought Pro once, for life. What changes?', `Nothing. You keep everything you bought, with no view limit. If you want the features we add later, your yearly price is ${formatUsd(LOYALTY_YEARLY_USD)} instead of ${formatUsd(PLAN_SETTINGS.pro_annual.yearlyUsd)}.`],
  ['Does a paid plan make my site compliant?', <>No tool can promise that. A banner is one part of it. <Link href="/features/will-this-keep-me-compliant" className={link}>What a banner does and doesn&apos;t cover</Link>.</>],
]

export function NewPricingPage() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Cookie Banner Generator',
    description: 'Cookie banner generator with modes for PIPEDA, Quebec Law 25, GDPR, and CCPA. A banner does not make a site legally compliant. Not a Google-certified CMP.',
    image: 'https://www.cookie-banner.ca/opengraph-image',
    brand: { '@type': 'Brand', name: 'Cookie-Banner.ca' },
    offers: [...CARD_PLANS.filter((plan) => plan !== 'business'), ...BUSINESS_SIZES].map((plan) => ({
      '@type': 'Offer', name: planLabelFor(plan),
      description: `${formatViews(PLAN_SETTINGS[plan].monthlyViews)} banner views a month${PLAN_SETTINGS[plan].yearlyUsd ? `, given as one total of ${formatViews(includedViews(plan))} for the year` : ''}.`,
      price: String(PLAN_SETTINGS[plan].yearlyUsd), priceCurrency: 'USD', availability: 'https://schema.org/InStock',
    })),
  }
  return (
    <div className="min-h-screen bg-background bg-[linear-gradient(180deg,#e3f2f4_0,hsl(var(--background))_40rem)] bg-no-repeat dark:bg-[linear-gradient(180deg,#0f2a31_0,hsl(var(--background))_40rem)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <Header sticky={false} />
      <main>
        <section className="px-5 pb-20 pt-6 dark:bg-[linear-gradient(180deg,#0f2a31_0%,hsl(var(--background))_36rem)] md:px-8 md:pb-28 md:pt-6">
          <div className="mx-auto max-w-6xl">
            <PlanChooser full heading={(
              <div className="text-center">
                <h1 className="text-4xl font-medium sm:text-5xl">Pricing</h1>
              </div>
            )} underBox={trafficCheckFrom() ? (
              <p className="mb-6 mt-4 text-balance text-center text-sm text-muted-foreground">
                Not sure? <Link href="/auth/signup" className={link}>Put the banner on your site for free</Link> and we&apos;ll email your real number after 7 days.
              </p>
            ) : null} underCards={(
              <aside aria-label="Help with setup" className="mt-8 flex items-start justify-center gap-3 rounded-lg border border-border px-5 py-4 text-sm md:items-center">
                <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0 text-primary md:mt-0" aria-hidden="true" />
                <div className="flex min-w-0 flex-col gap-x-2 gap-y-1 md:flex-row">
                  <p className="font-medium">Need help setting up your banner?</p>
                  <p className="text-pretty text-muted-foreground">
                    Our support team can help on any plan. Email <a href="mailto:support@cookie-banner.ca" className={`${link} whitespace-nowrap`}>support@cookie-banner.ca</a>.
                  </p>
                </div>
              </aside>
            )} />
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-20 md:px-8 md:pb-28" aria-labelledby="questions">
          <h2 id="questions" className="mb-2 text-3xl font-medium">Questions</h2>
          <dl className="divide-y divide-border">
            {QUESTIONS.map(([question, answer]) => (
              <div key={question} className="grid gap-2 py-6 md:grid-cols-[1fr_1.6fr] md:gap-8">
                <dt className="font-medium">{question}</dt>
                <dd className="max-w-[65ch] text-pretty text-muted-foreground">{answer}</dd>
              </div>
            ))}
          </dl>
          <SupportForm />
        </section>
      </main>
      <Footer />
    </div>
  )
}
