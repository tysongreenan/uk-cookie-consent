'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { NoticeBox, StepButton } from '@/components/usage/usage-notice'
import { useCheckout } from '@/components/usage/use-checkout'
import { useUsage, type UsageAnswer } from '@/components/usage/use-usage'
import {
  BUSINESS_SIZES, LOYALTY_YEARLY_USD, PLAN_ORDER, PLAN_SETTINGS, REFUND_LINE, TOPUP_USD, formatUsd, formatViews, formatViewsShort, isBusiness, type BillingPeriod, type MeteredPlan,
} from '@/lib/plan-settings'
import { LIFETIME_BUSINESS_LINE, RUN_OUT_LINE, cardFor } from '@/lib/plan-copy'
import { dueLine, endLine, formatCount, formatPace, longDay, moveUpFor, moveUpPrice, noLimitLine, noticeFor, stepFor } from '@/lib/usage-copy'
import { DEFAULT_PERIOD, askedPeriod, askedPlan, buyPath, noteLeaving, offerFor, periodQuery } from '@/lib/buy-flow'
import { BuyFlow } from './buy-flow'
import { buyLink } from './plan-chooser'
import { PeriodSwitch, noteInAddress, periodInAddress } from './period-switch'
import { PlanCards, type BusinessSize } from './plan-cards'
import { CompareTable } from './compare-table'

const perYear = (plan: MeteredPlan) => `${formatUsd(PLAN_SETTINGS[plan].yearlyUsd)} a year`

/** Three digits, never more than they get. */
const roundedDown = (views: number): number => {
  const step = 10 ** Math.max(0, String(views).length - 3)
  return Math.floor(views / step) * step
}

export function NewUpgradePage() {
  const { data: session, status } = useSession()
  const params = useSearchParams()
  const asked = askedPlan(params.get('plan'))
  const period = askedPeriod(params.get('period'))
  const usage = useUsage()
  // The steps for the plan in the link. Accounts that can't buy it see their own plan and all the others,
  // and so do people who own Pro for life until they picked something: they have an offer of their own.
  const offer = asked && session && usage.status === 'ready' ? offerFor(usage.answer, asked) : null
  const ownsPro = usage.status === 'ready' && ['pro', 'pro_lifetime'].includes(usage.answer.usage?.planTier ?? '')
  const steps = asked && offer?.kind !== 'no' && !(ownsPro && !period) ? asked : null

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header sticky={false} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-20 pt-10 md:px-8 md:pt-14">
        {steps ? (
          <div className="mx-auto max-w-md">
            <Link href={`${session ? '/upgrade' : '/pricing'}${periodQuery(period)}`} className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />All plans
            </Link>
            <BuyFlow
              key={steps}
              plan={steps}
              period={period}
              pay={params.get('checkout') === '1'}
              back={params.get('back') === '1'}
              onPeriod={(next) => window.history.replaceState(null, '', buyPath(steps, next))}
              usage={usage}
            />
          </div>
        ) : (
          <>
            {status === 'loading' || (session && usage.status === 'loading') ? <Loading /> : null}
            {status !== 'loading' && !session ? <SignedOut /> : null}
            {session && usage.status === 'error' ? (
              <div role="alert" className="mx-auto max-w-xl text-center">
                <h1 className="text-3xl font-medium">We couldn&apos;t load your plan</h1>
                <p className="mt-2 text-muted-foreground">Nothing has been charged. Try again in a moment.</p>
                <Button className="mt-6" onClick={usage.retry}>Try again</Button>
              </div>
            ) : null}
            {session && usage.status === 'ready' ? <SignedIn answer={usage.answer} asked={asked} /> : null}
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}

function Loading() {
  return (
    <div role="status" aria-label="Loading your plan">
      <Skeleton className="mb-8 mt-10 h-12 w-72 max-w-full" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[34rem]" />)}</div>
    </div>
  )
}

function Title({ children, lede }: { children: string; lede: string }) {
  return (
    <div className="mb-8 max-w-2xl">
      <h1 className="text-balance text-4xl font-medium">{children}</h1>
      <p className="mt-3 text-pretty text-muted-foreground">{lede}</p>
    </div>
  )
}

// ── Not signed in ───────────────────────────────────────────────────

/** The switch above the cards, kept in the address like on the pricing page. */
function usePeriod() {
  const [period, setPeriod] = useState<BillingPeriod>(DEFAULT_PERIOD)
  useEffect(() => setPeriod(periodInAddress()), [])
  const pick = (next: BillingPeriod) => {
    setPeriod(next)
    noteInAddress({ period: next })
  }
  return [period, pick] as const
}

function SignedOut() {
  const [period, setPeriod] = usePeriod()
  const [size, setSize] = useState<BusinessSize | null>(null)
  return (
    <>
      <Title lede="Pay by the month or by the year.">Pick a plan</Title>
      <PeriodSwitch period={period} onPeriod={setPeriod} className="mb-6" />
      <PlanCards
        period={period}
        size={size}
        onSize={setSize}
        action={(plan) => {
          const { href, label } = buyLink(plan, period)
          return <Button asChild size="lg" variant={plan === 'pro_annual' ? 'default' : 'outline'} className="w-full px-3"><Link href={href}>{label}</Link></Button>
        }}
      />
    </>
  )
}

// ── Signed in ───────────────────────────────────────────────────────

function SignedIn({ answer, asked }: { answer: UsageAnswer; asked: MeteredPlan | null }) {
  const { usage, access, ownerName } = answer
  const back = (
    <Link href="/dashboard/usage" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />Usage and plan
    </Link>
  )
  if (access !== 'owner' || !usage) {
    return <>{back}<Title lede={`This workspace runs on ${ownerName || 'its owner'}'s plan, so only they can change it. To buy a plan for yourself, switch to your own workspace first.`}>Ask the workspace owner</Title></>
  }
  if (usage.planTier === 'pro_lifetime' || usage.planTier === 'pro') return <>{back}<Lifetime wantsBusiness={isBusiness(asked)} /></>
  if (!usage.plan) {
    return <>{back}<Title lede="Your plan was set up by hand. Email support@cookie-banner.ca and a person will change it for you.">You have a custom plan</Title></>
  }
  return <>{back}<ChangePlan answer={answer} current={usage.plan} /></>
}

function ChangePlan({ answer, current }: { answer: UsageAnswer; current: MeteredPlan }) {
  const usage = answer.usage!
  const { buy, busy, opening, error } = useCheckout()
  // Someone who pays sees the prices of the way they pay now. Free has nothing to compare with yet, so it can switch.
  const [picked, setPicked] = usePeriod()
  const period = usage.billing ?? picked
  const step = stepFor(usage)
  const pick = step?.kind === 'plan' ? step.plan : null
  const above = (plan: MeteredPlan) => PLAN_ORDER.indexOf(plan) > PLAN_ORDER.indexOf(current)
  const [size, setSize] = useState<BusinessSize | null>(isBusiness(pick) ? (pick as BusinessSize) : isBusiness(current) ? (current as BusinessSize) : null)
  const notice = noticeFor(usage)
  // The notice already names the day and the limit.
  const noLimit = notice ? null : noLimitLine(usage)
  const ending = endLine(usage)
  const due = dueLine(usage)

  const views = `${usage.about ? 'about ' : ''}${formatCount(usage.used, usage.about)}`
  const lede = `Your banners used ${views}${usage.period.kind === 'year' && usage.limit ? ` of ${formatViews(usage.limit.included)}` : ''} views so far this ${usage.period.kind}${usage.monthlyPace && usage.period.kind === 'year' ? `, a pace of ${formatPace(usage.monthlyPace)} a month` : ''}.`
  const note = (plan: MeteredPlan) => {
    if (usage.ends) return null
    if (!above(plan)) return plan === current || plan === 'free' || usage.ownsLifetime ? null : `From the end of the ${usage.billing} you paid for`
    const move = moveUpFor(usage, plan)
    return move ? `${moveUpPrice(move).replace(/^./, (c) => c.toUpperCase())} now, ${formatViewsShort(roundedDown(move.views)).replace(' ', '\u00a0')} more views` : null
  }
  const action = (plan: MeteredPlan) => {
    // Paid by the month: the same plan by the year is the one thing left to change about it.
    if (plan === current && usage.billing === 'month' && !usage.ends) return <Button size="lg" variant="outline" asChild className="w-full px-3"><Link href={buyPath(plan)}>Pay by the year</Link></Button>
    if (plan === current) return <Button size="lg" variant="outline" disabled className="w-full px-3">Your plan now</Button>
    if (usage.ends) {
      if (plan === 'free' && usage.ends.then === 'free') return <Button size="lg" variant="ghost" disabled className="w-full px-3">Yours from {longDay(usage.ends.on)}</Button>
      return <Button size="lg" variant="outline" asChild className="w-full px-3"><Link href="/dashboard/billing">Turn yours back on first</Link></Button>
    }
    if (!above(plan)) {
      // Cancelling takes a lifetime owner back to Pro, so a smaller plan is never a step they'd want.
      if (usage.ownsLifetime && plan !== 'free') return <Button size="lg" variant="ghost" disabled className="w-full px-3">Less than you own</Button>
      if (plan === 'free') return <Button size="lg" variant="ghost" asChild className="w-full px-3"><Link href="/dashboard/billing">Cancel in Billing</Link></Button>
      const smaller = { plan, period: usage.billing ?? 'year' }
      return (
        <Button size="lg" variant="ghost" aria-disabled={opening} onClick={() => buy(smaller)} className="w-full px-3">
          {busy(smaller) ? 'Opening Stripe' : `Move down to ${PLAN_SETTINGS[plan].name}`}
        </Button>
      )
    }
    const verb = current === 'free' ? 'Get' : 'Move up to'
    const variant = plan === pick || (!pick && plan === 'pro_annual') ? 'default' : 'outline'
    // Paying by the year already: the bigger plan is by the year too, so there is nothing to pick.
    if (usage.billing !== 'year') return <Button size="lg" variant={variant} asChild className="w-full px-3"><Link href={buyPath(plan, period === DEFAULT_PERIOD ? null : period)}>{`${verb} ${PLAN_SETTINGS[plan].name}`}</Link></Button>
    const yearly = { plan, period: 'year' as const }
    return (
      <Button size="lg" variant={variant} aria-disabled={opening} onClick={() => buy(yearly, () => noteLeaving(answer))} className="w-full px-3">
        {busy(yearly) ? 'Opening payment page' : `${verb} ${PLAN_SETTINGS[plan].name}`}
      </Button>
    )
  }
  return (
    <>
      <Title lede={lede}>{current === 'free' ? 'Move up from Free' : 'Change your plan'}</Title>
      {notice ? <div className="mb-8"><NoticeBox notice={notice}><StepButton usage={usage} period={period} /></NoticeBox></div> : null}
      {noLimit ? <p className="-mt-4 mb-8 max-w-2xl text-pretty font-medium">{noLimit}</p> : null}
      {ending ? <p className="-mt-4 mb-8 max-w-2xl text-pretty font-medium">{ending} To change plan, turn yours back on first.</p> : null}
      {due ? <p className="-mt-4 mb-8 max-w-2xl text-pretty font-medium">{due}</p> : null}
      <p role="alert" className="mb-4 font-medium text-destructive empty:hidden">{error}</p>
      {usage.billing ? null : <PeriodSwitch period={period} onPeriod={setPicked} className="mb-6" />}
      <PlanCards
        period={period}
        size={size}
        onSize={setSize}
        current={current}
        ownsLifetime={usage.ownsLifetime}
        note={note}
        highlight={pick ? { plan: pick, label: 'Fits your views' } : null}
        action={action}
      />
      <div className="mt-6 max-w-3xl space-y-2 text-pretty text-sm text-muted-foreground">
        {usage.ownsLifetime ? null : <p>{RUN_OUT_LINE}</p>}
        <p>{current !== 'free' ? 'Moving up costs only the difference for the rest of your ' + (usage.billing ?? 'year') + '. ' : ''}Prices are before tax. {REFUND_LINE[period]}</p>
      </div>
      {/* The notice above may already offer the same button. */}
      {usage.limit && !(notice && step?.kind === 'topup') ? <JustViews plan={current} buying={busy({ topups: 1 })} buy={() => buy({ topups: 1 })} /> : null}
      <CompareTable
        className="mt-16"
        period={period}
        size={size}
        current={current}
        highlight={pick ? cardFor(pick) : above('pro_annual') && !usage.ends ? 'pro_annual' : null}
        ownsLifetime={usage.ownsLifetime}
        action={action}
        note={note}
      />
    </>
  )
}

/** Running out once doesn't need a bigger plan. */
function JustViews({ plan, buying, buy }: { plan: MeteredPlan; buying: boolean; buy: () => void }) {
  return (
    <section className="mt-10 flex flex-col gap-4 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="just-views">
      <div>
        <h2 id="just-views" className="font-medium">{plan === 'free' ? 'Just one busy month?' : 'Just need some more views?'}</h2>
        <p className="mt-1 max-w-[60ch] text-pretty text-sm text-muted-foreground">
          Stay on {PLAN_SETTINGS[plan].name} and add {formatViews(PLAN_SETTINGS[plan].topupViews)} views. It&apos;s one payment, they don&apos;t expire, and you keep them if you change plan.
        </p>
      </div>
      <Button variant="outline" onClick={buy} aria-disabled={buying} className="shrink-0">{buying ? 'Opening payment page' : `Add views for ${formatUsd(TOPUP_USD)}`}</Button>
    </section>
  )
}

function Lifetime({ wantsBusiness }: { wantsBusiness: boolean }) {
  const { buy, busy, error } = useCheckout()
  const yearly = { plan: 'pro_annual' as const, period: 'year' as const }
  return (
    <div className="max-w-2xl">
      <Title lede="You bought Pro once, for life. You keep everything you bought, with no view limit, whether or not you take this offer.">Your Pro is yours to keep</Title>
      <section className="rounded-lg border border-border bg-card p-6 shadow-sm" aria-labelledby="yearly-offer">
        <h2 id="yearly-offer" className="text-lg font-medium">Add everything new, for {formatUsd(LOYALTY_YEARLY_USD)} a year</h2>
        <p className="mt-1 text-sm text-muted-foreground">The yearly price is {formatUsd(PLAN_SETTINGS.pro_annual.yearlyUsd)} for new customers. Yours is {formatUsd(LOYALTY_YEARLY_USD)} because you already paid for Pro.</p>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm marker:text-primary">
          <li>Consent logs, a record of each choice</li>
          <li>Your own look for the Accessibility Menu</li>
          <li>Features we add while you subscribe</li>
        </ul>
        <Button size="lg" className="mt-6 w-full sm:w-auto" onClick={() => buy(yearly)} aria-disabled={busy(yearly)}>
          {busy(yearly) ? 'Opening payment page' : `Add yearly Pro, ${formatUsd(LOYALTY_YEARLY_USD)} a year`}
        </Button>
        <p role="alert" className="mt-3 text-sm font-medium text-destructive empty:hidden">{error}</p>
        <p className="mt-4 text-sm text-muted-foreground">US dollars, before tax. Full refund in your first 30 days. If you cancel, you go back to the Pro you bought.</p>
      </section>
      {wantsBusiness ? (
        <section className="mt-6 rounded-lg border border-border bg-card p-6" aria-labelledby="business-offer">
          <h2 id="business-offer" className="font-medium">Looking for Business?</h2>
          <p className="mt-1 text-pretty text-sm text-muted-foreground">You already have no view limit. {LIFETIME_BUSINESS_LINE} The rest is the same as yearly Pro.</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {BUSINESS_SIZES.map((plan) => (
              <Button key={plan} variant="outline" asChild className="h-auto min-h-10 whitespace-normal">
                <Link href={buyPath(plan, DEFAULT_PERIOD)}>{`${plan === 'business' ? 'Get Business' : 'With support from a person'}, ${perYear(plan)}`}</Link>
              </Button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
