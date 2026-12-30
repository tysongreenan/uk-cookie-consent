import Link from 'next/link'
import { PlanChooser } from '@/components/pricing/plan-chooser'
import { PLAN_SETTINGS, formatUsd, formatViews, newPricingOn } from '@/lib/plan-settings'
import { SectionHead } from './section-head'

type PriceCard = {
  tier: string
  price: string
  unit?: string
  desc: string
  features: { text: string; muted?: boolean; emphasized?: boolean }[]
  ctaLabel: string
  ctaHref: string
  recommended?: boolean
  enterprise?: boolean
  /** Optional link to roadmap for Pro plans */
  roadmapNote?: string
}

const CARDS: PriceCard[] = [
  {
    tier: 'Free',
    price: '$0',
    unit: 'forever',
    desc: 'Everything most small sites need, with a small "powered by" badge.',
    features: [
      { text: '1 banner' },
      { text: '7 layouts' },
      { text: 'PIPEDA · Law 25 · GDPR · CCPA' },
      { text: 'EN / FR + 14 languages' },
      { text: 'Privacy policy generator (copy free)' },
      { text: 'Copy-paste install' },
      { text: '"Powered by" badge', muted: true },
      { text: 'Standard support', muted: true },
    ],
    ctaLabel: 'Start free',
    ctaHref: '/builder',
  },
  {
    tier: 'Pro · One-time',
    price: '$99',
    unit: 'USD once',
    desc: "Pro as it is today, with security patches. New features are not included.",
    features: [
      { text: '14 layouts' },
      { text: 'Unlimited banners & domains' },
      { text: 'No "powered by" badge' },
      { text: 'Hosted privacy policies + custom URL' },
      { text: 'Consent analytics' },
      { text: 'Geo-targeting' },
      { text: 'Unlimited team members' },
      { text: 'Security patches forever' },
    ],
    ctaLabel: 'Buy once · $99',
    ctaHref: '/pricing',
    roadmapNote: "See what you're missing →",
  },
  {
    tier: 'Pro · Annual',
    price: '$99',
    unit: 'USD / year',
    desc: 'Pro plus every feature we add later. Cancel anytime.',
    features: [
      { text: 'Everything in Pro', emphasized: true },
      { text: 'Consent logs (audit trail)' },
      { text: 'Privacy policy version history' },
      { text: 'Every future feature' },
      { text: 'Not a Google-certified CMP', muted: true },
    ],
    ctaLabel: 'Get Pro Annual',
    ctaHref: '/pricing',
    recommended: true,
    roadmapNote: "See what's coming →",
  },
  {
    tier: 'Enterprise',
    price: 'Custom',
    desc: 'For teams that want a named contact and help getting set up.',
    features: [
      { text: 'Everything in Pro Annual' },
      { text: 'Dedicated support contact' },
      { text: 'Help with onboarding' },
      { text: 'Support agreement on request' },
    ],
    ctaLabel: 'Talk to sales',
    ctaHref: '/contact',
    enterprise: true,
  },
]

function NewPricingSection() {
  return (
    <section id="pricing" className="bg-background py-20 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <SectionHead
          title={<>Start free. Pay when your site grows.</>}
          lede={`Free covers ${formatViews(PLAN_SETTINGS.free.monthlyViews)} banner views a month. Paid plans start at ${formatUsd(PLAN_SETTINGS.starter.yearlyUsd)} a year.`}
        />
        <PlanChooser />
        <p className="mt-4 text-center text-sm">
          <Link href="/pricing" className="font-medium text-primary underline underline-offset-4">Not sure which one? Check your traffic and compare plans</Link>
        </p>
      </div>
    </section>
  )
}

export function PricingSection() {
  if (newPricingOn()) return <NewPricingSection />
  return (
    <section id="pricing" className="bg-background py-20 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <SectionHead
          title={<>Free for one banner.<br />Pro is $99, once or yearly.</>}
          lede="No per-domain fees. Free is one banner. Pro removes that limit and includes team members."
        />

        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-4">
          {CARDS.map((card) => (
            <PriceCardItem key={card.tier} card={card} />
          ))}
        </div>

        <p className="mt-9 text-center text-sm text-muted-foreground">
          All plans include{' '}
          <strong className="font-semibold text-foreground">
            PIPEDA, Law 25, GDPR &amp; CCPA
          </strong>{' '}
          consent choices. A banner does not make a site legally compliant by itself. 30-day money-back guarantee on Pro. Prices in USD. HST may apply.{' '}
          <Link href="/roadmap" className="font-medium text-primary underline-offset-2 hover:underline">
            See the product roadmap
          </Link>
          {' '}for what&apos;s shipping next.
        </p>
      </div>
    </section>
  )
}

function PriceCardItem({ card }: { card: PriceCard }) {
  const enterprise = card.enterprise
  const recommended = card.recommended

  const cardClass = enterprise
    ? 'border-[#0f2a31] bg-[#0f2a31] text-white'
    : recommended
      ? 'border-primary bg-background shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)] ring-2 ring-primary/30'
      : 'border-border bg-muted/60'

  return (
    <article className={`relative flex flex-col rounded-2xl border p-6 ${cardClass}`}>
      {recommended ? (
        <span className="absolute right-5 top-5 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
          Recommended
        </span>
      ) : null}
      <span className={`text-base font-semibold ${enterprise ? 'text-white' : 'text-foreground'}`}>
        {card.tier}
      </span>
      <div className="mt-3 flex flex-wrap items-baseline gap-1.5">
        <span
          className={`font-heading font-semibold leading-none tracking-[-0.015em] ${
            enterprise ? 'text-4xl text-white' : 'text-5xl text-foreground'
          }`}
        >
          {card.price}
        </span>
        {card.unit ? (
          <span className={`whitespace-nowrap text-sm ${enterprise ? 'text-white/70' : 'text-muted-foreground'}`}>
            {card.unit}
          </span>
        ) : null}
      </div>
      <p className={`mt-2 min-h-[42px] text-sm ${enterprise ? 'text-white/75' : 'text-muted-foreground'}`}>
        {card.desc}
      </p>

      <ul className="mt-5 flex flex-1 flex-col gap-2.5 text-[14px] leading-snug">
        {card.features.map((f) => (
          <li
            key={f.text}
            className={`flex items-start gap-2 ${
              f.muted
                ? enterprise
                  ? 'text-white/60'
                  : 'text-muted-foreground'
                : enterprise
                  ? 'text-white/90'
                  : 'text-foreground'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex-none font-semibold ${
                f.muted ? (enterprise ? 'text-white/60' : 'text-muted-foreground') : enterprise ? 'text-[#8fd6e0]' : 'text-primary'
              }`}
            >
              {f.muted ? '–' : '✓'}
            </span>
            {f.emphasized ? <strong className="font-semibold">{f.text}</strong> : <span>{f.text}</span>}
          </li>
        ))}
      </ul>

      {card.roadmapNote ? (
        <Link
          href="/roadmap"
          className={`mt-4 text-center text-[13px] font-medium underline-offset-2 hover:underline ${
            enterprise ? 'text-white/75 hover:text-white' : 'text-primary'
          }`}
        >
          {card.roadmapNote}
        </Link>
      ) : null}

      <Link
        href={card.ctaHref}
        className={`${card.roadmapNote ? 'mt-3' : 'mt-6'} inline-flex h-11 w-full items-center justify-center rounded-lg px-5 text-[15px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          enterprise
            ? 'bg-white text-[#0f2a31] hover:bg-white/90'
            : recommended
              ? 'bg-primary text-primary-foreground hover:bg-[hsl(var(--primary-hover))]'
              : 'border border-border bg-background text-foreground hover:bg-muted'
        }`}
      >
        {card.ctaLabel}
      </Link>
    </article>
  )
}
