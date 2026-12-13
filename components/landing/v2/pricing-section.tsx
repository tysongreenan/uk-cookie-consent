import Link from 'next/link'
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
    desc: "Lock in today's features forever. Security patches, no new features.",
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
    desc: 'Pro + every new feature we ship. Cancel anytime.',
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

export function PricingSection() {
  return (
    <section id="pricing" className="overflow-visible bg-background py-20 lg:py-24">
      <div className="mx-auto max-w-[1312px] px-5 md:px-8">
        <SectionHead
          title={<>Free forever.<br />Pro is $99 — your call how.</>}
          lede="No per-domain fees. Free is one banner. Pro removes that limit and includes team members."
        />

        <div className="grid grid-cols-1 items-stretch gap-4 overflow-visible pt-4 md:grid-cols-2 lg:grid-cols-4">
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
    ? 'bg-carbon text-white border-carbon'
    : recommended
      ? 'bg-mint border-navy'
      : 'bg-background border-rule'

  return (
    <article
      className={`relative flex flex-col rounded-none border p-7 ${cardClass}`}
    >
      {recommended ? (
        <span className="absolute -top-3 left-7 z-10 rounded-sm bg-navy px-2.5 py-1 font-mono text-[11px] font-medium uppercase text-white">
          Recommended
        </span>
      ) : null}
      <span
        className={`text-sm font-semibold uppercase tracking-[0.04em] ${
          enterprise ? 'text-background/60' : recommended ? 'text-primary' : 'text-muted-foreground'
        }`}
      >
        {card.tier}
      </span>
      <div className="mt-3.5 flex flex-wrap items-baseline gap-1.5">
        <span
          className={`font-heading font-bold leading-none tracking-[-0.04em] ${
            enterprise ? 'text-3xl text-background' : recommended ? 'text-[52px] text-primary' : 'text-[52px] text-foreground'
          }`}
        >
          {card.price}
        </span>
        {card.unit ? (
          <span
            className={`whitespace-nowrap text-[13.5px] ${enterprise ? 'text-background/70' : 'text-muted-foreground'}`}
          >
            {card.unit}
          </span>
        ) : null}
      </div>
      <p
        className={`mt-1.5 min-h-[42px] text-sm ${
          enterprise ? 'text-background/70' : 'text-muted-foreground'
        }`}
      >
        {card.desc}
      </p>

      <ul className="mt-5 flex flex-1 flex-col gap-2.5 text-[13.5px] leading-snug">
        {card.features.map((f) => (
          <li
            key={f.text}
            className={`flex items-start gap-2 ${
              f.muted
                ? enterprise
                  ? 'text-background/55'
                  : 'text-muted-foreground'
                : enterprise
                  ? 'text-background/85'
                  : 'text-foreground/85'
            }`}
          >
            <span
              className={`flex-none font-bold ${
                f.muted
                  ? 'text-muted-foreground'
                  : enterprise
                    ? 'text-[#6FCDDC]'
                    : 'text-primary'
              }`}
            >
              {f.muted ? '–' : '✓'}
            </span>
            {f.emphasized ? (
              <strong className={`font-semibold ${enterprise ? 'text-background' : 'text-foreground'}`}>
                {f.text}
              </strong>
            ) : (
              <span>{f.text}</span>
            )}
          </li>
        ))}
      </ul>

      {card.roadmapNote ? (
        <Link
          href="/roadmap"
          className={`mt-4 text-center text-[12.5px] font-medium underline-offset-2 hover:underline ${
            enterprise
              ? 'text-background/70 hover:text-background'
              : recommended
                ? 'text-primary'
                : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {card.roadmapNote}
        </Link>
      ) : null}

      <Link
        href={card.ctaHref}
        className={`${card.roadmapNote ? 'mt-3' : 'mt-6'} inline-flex h-[52px] w-full items-center justify-center rounded-md px-5 font-mono text-[14px] font-medium uppercase transition-colors ${
          enterprise
            ? 'bg-white text-black hover:bg-sky'
            : recommended
              ? 'bg-primary text-primary-foreground hover:bg-[hsl(var(--primary-hover))]'
              : 'border border-input bg-background text-foreground hover:border-foreground'
        }`}
      >
        {card.ctaLabel}
      </Link>
    </article>
  )
}
