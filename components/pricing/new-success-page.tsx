'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { CheckCircle, Loader2 } from 'lucide-react'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { Button } from '@/components/ui/button'
import { captureEvent } from '@/lib/analytics'
import { postPayBuilderHref } from '@/lib/builder-draft'
import { LEFT_NOTE } from '@/lib/buy-flow'
import { BILLING_CYCLE, formatViews, isMeteredPlan, planLabelFor, type MeteredPlan } from '@/lib/plan-settings'
import type { UsageSummary } from '@/lib/plan-usage'
import { readLastSiteUrl } from '@/lib/scan-url'
import { boughtLine } from '@/lib/usage-copy'

type Purchase = { kind: 'plan' | 'topup'; plan: string | null; views: number | null; receipt: string | null; /** Paid by the month. */ monthly?: boolean; /** What their account has now. */ usage?: UsageSummary | null; /** A move to a bigger plan: the address names the plan, and says nothing about a payment. */ move?: { from: string; /** The difference is still to be paid. */ bill: { url: string; failed: boolean; same: boolean } | null } }
type Paid = { step: 'waiting' | 'slow' | 'done'; bought: Purchase }
type State = Paid | { step: 'loading' } | { step: 'unpaid'; bought?: Purchase } | { step: 'unknown' }

const TRY_EVERY_MS = 2000
const TRIES = 15

/** One look at whether the payment has reached the account. */
async function look(sessionId: string | null, changedTo: string | null, period: string | null): Promise<State> {
  if (sessionId) {
    const response = await fetch(`/api/upgrade/session?session_id=${encodeURIComponent(sessionId)}`)
    if (response.status === 404 || response.status === 400) return { step: 'unknown' }
    if (!response.ok) throw new Error(String(response.status))
    const s = await response.json()
    if (!s.paid) return { step: 'unpaid' }
    const bought: Purchase = { kind: s.kind, plan: s.planTier, views: s.views, receipt: s.receiptUrl, monthly: s.billingCycle === BILLING_CYCLE.month }
    if (!s.activated) return { step: 'waiting', bought }
    // Someone who also owns lifetime Pro has no view limit, whatever the plan says.
    if (s.kind === 'plan') bought.usage = await fetch('/api/account/usage').then((r) => r.json()).then((d) => d.usage ?? null).catch(() => null)
    return { step: 'done', bought }
  }
  if (!isMeteredPlan(changedTo)) return { step: 'unknown' }
  const response = await fetch(`/api/upgrade/change?plan=${changedTo}${period === 'month' ? '&period=month' : ''}`)
  if (!response.ok) throw new Error(String(response.status))
  const { now, done, bill } = await response.json()
  const bought: Purchase = { kind: 'plan', plan: changedTo, views: null, receipt: null, move: { from: now, bill } }
  if (!done) return { step: bill && (bill.failed || !bill.same) ? 'unpaid' : 'waiting', bought }
  bought.usage = await fetch('/api/account/usage').then((r) => r.json()).then((d) => d.usage ?? null).catch(() => null)
  return { step: 'done', bought }
}

/** Where Stripe sends people after paying. Waits until the account has what they bought, then says so. */
export function NewSuccessPage() {
  const params = useSearchParams()
  const { status, update } = useSession()
  const [state, setState] = useState<State>({ step: 'loading' })
  const [bannerId, setBannerId] = useState<string | null>(null)
  const sessionId = params.get('session_id')
  const changedTo = params.get('plan')
  const period = params.get('period')
  const seen = useRef(false)
  // Going back from here must not say "Nothing was charged".
  useEffect(() => { try { sessionStorage.removeItem(LEFT_NOTE) } catch { /* no storage */ } }, [])

  useEffect(() => {
    if (status !== 'authenticated') return
    let stopped = false
    let round = 0
    let timer: ReturnType<typeof setTimeout>
    const check = async (tries: number, mine: number) => {
      // A failed look counts as a try; the payment itself is safe either way.
      const next = await look(sessionId, changedTo, period).catch(() => null)
      if (stopped || mine !== round) return
      if (next?.step === 'waiting' && tries >= TRIES) return setState({ ...next, step: 'slow' })
      if (next) setState(next)
      if (!next && tries >= TRIES) return setState({ step: 'unknown' })
      const paying = next?.step === 'unpaid' && next.bought
      if (!next || next.step === 'waiting' || (paying && tries < TRIES)) timer = setTimeout(() => check(tries + 1, mine), TRY_EVERY_MS)
    }
    void check(1, round)
    // Back from paying the bill in another tab, or later: look again.
    const again = () => { clearTimeout(timer); void check(1, ++round) }
    window.addEventListener('focus', again)
    return () => { stopped = true; clearTimeout(timer); window.removeEventListener('focus', again) }
  }, [status, sessionId, changedTo, period])

  const done = state.step === 'done' ? state.bought : null
  useEffect(() => {
    if (!done || seen.current) return
    seen.current = true
    captureEvent('upgrade_success_viewed', { plan_tier: done.plan, kind: done.kind })
    if (done.kind === 'plan') {
      // The sign-in still says the old plan until it is refreshed.
      void update()
      fetch('/api/banners/simple').then((r) => (r.ok ? r.json() : null)).then((d) => setBannerId(d?.banners?.[0]?.id ?? null)).catch(() => {})
    }
  }, [done, update])

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header sticky={false} />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-24 pt-16 text-center md:pt-24" aria-live="polite">
        <Content state={state} signedOut={status === 'unauthenticated'} bannerId={bannerId} />
      </main>
      <Footer />
    </div>
  )
}

function Content({ state, signedOut, bannerId }: { state: State; signedOut: boolean; bannerId: string | null }) {
  if (signedOut) {
    return <Message title="Sign in to see your plan" body="If you paid, your account already has it."><Button asChild size="lg"><Link href="/auth/signin?callbackUrl=/dashboard/usage">Sign in</Link></Button></Message>
  }
  if (state.step === 'loading') return <Message busy title="Checking your payment" body="This takes a few seconds." />
  if (state.step === 'unpaid' && state.bought?.move?.bill) {
    const { plan, move } = state.bought
    if (!move!.bill!.same) {
      return (
        <Message title="An earlier bill isn't paid" body={`Pay it first, then pick ${planLabelFor(plan as MeteredPlan)} again. ${stillOn(move!.from)}`}>
          <Button asChild size="lg"><a href={move!.bill!.url} target="_blank" rel="noreferrer">Pay the bill</a></Button>
          <p className="mt-4 text-sm"><Link href="/dashboard/usage" className="text-primary underline underline-offset-4">Go to usage</Link></p>
        </Message>
      )
    }
    return (
      <Message title="Your card didn't go through" body={`Pay the difference and ${changeLabel(plan as MeteredPlan, move!.from)} starts within a minute. ${stillOn(move!.from)}`}>
        <Button asChild size="lg"><a href={move!.bill!.url} target="_blank" rel="noreferrer">Pay the difference</a></Button>
        <p className="mt-4 text-sm"><Link href="/dashboard/usage" className="text-primary underline underline-offset-4">Go to usage</Link></p>
      </Message>
    )
  }
  if (state.step === 'unpaid') {
    return <Message title="This payment didn't go through" body="Nothing was charged. You can try again."><Button asChild size="lg"><Link href="/upgrade">Back to plans</Link></Button></Message>
  }
  if (state.step === 'unknown') {
    return (
      <Message title="We couldn't look up this payment" body="If you paid, your views or plan show up under Usage. If they don't, email support@cookie-banner.ca and we'll sort it out.">
        <Button asChild size="lg"><Link href="/dashboard/usage">Go to usage</Link></Button>
      </Message>
    )
  }
  const { bought } = state as Paid
  const what = bought.kind === 'topup' ? `${formatViews(bought.views ?? 0)} views` : isMeteredPlan(bought.plan) ? (state.step === 'done' ? planLabelFor(bought.plan) : changeLabel(bought.plan, bought.move?.from)) : 'your plan'
  if (bought.move && state.step === 'waiting') {
    return bought.move.bill
      ? <Message busy title="Waiting for your payment" body={`${what} starts as soon as it's confirmed. ${stillOn(bought.move.from)}`} />
      : <Message busy title="Checking your plan" body="This takes a few seconds." />
  }
  if (bought.move && state.step === 'slow') {
    return (
      <Message title={`${what} isn't on yet`} body={`If you just paid for it, give it a few minutes and don't pay again. ${stillOn(bought.move.from)} If it isn't there in an hour, email support@cookie-banner.ca.`}>
        <Button asChild size="lg"><Link href="/dashboard/usage">Go to usage</Link></Button>
      </Message>
    )
  }
  if (state.step === 'waiting') return <Message busy title="Payment received" body={`Adding ${what} to your account.`} />
  if (state.step === 'slow') {
    return (
      <Message title="Payment received" body={`We're still adding ${what} to your account. You don't need to wait here or pay again. If it isn't there in an hour, email support@cookie-banner.ca.`}>
        <Button asChild size="lg"><Link href="/dashboard/usage">Go to usage</Link></Button>
      </Message>
    )
  }
  const receipt = bought.receipt ? <a href={bought.receipt} className="mt-4 inline-block text-sm text-primary underline underline-offset-4">See your receipt</a> : null
  if (bought.kind === 'topup') {
    return (
      <Message good title={`${what} added`} body="They're used after the views in your plan, and they don't expire. If your banner had stopped, it's back within about 10 minutes.">
        <Button asChild size="lg"><Link href="/dashboard/usage">See your usage</Link></Button>
        <br />{receipt}
      </Message>
    )
  }
  const plan = isMeteredPlan(bought.plan) ? bought.plan : null
  return (
    <Message good title={`You're on ${what}`} body={`${plan && bought.usage ? boughtLine(bought.usage, plan) : ''}${bought.move ? (bought.usage?.limit ? '' : 'Your account has it now.') : `It renews ${bought.monthly ? 'every month' : 'once a year'}, and you can cancel any time in Settings.`}`}>
      {bannerId
        ? <Button asChild size="lg"><Link href="/dashboard">Go to your dashboard</Link></Button>
        : <Button asChild size="lg"><Link href={postPayBuilderHref({ siteUrl: readLastSiteUrl() })}>Make your first banner</Link></Button>}
      <br />{receipt}
    </Message>
  )
}

/** Until the difference is paid nothing changes, so say what they have. */
const stillOn = (plan: string) => (isMeteredPlan(plan) ? `Until then you're on ${planLabelFor(plan)}, with the views you had.` : 'Until then nothing changes.')

/** Going from monthly to yearly on the same plan: its name alone doesn't say what is new. */
const changeLabel = (plan: MeteredPlan, from?: string): string => `${planLabelFor(plan)}${from === plan ? ' by the year' : ''}`

function Message({ title, body, busy, good, children }: { title: string; body: string; busy?: boolean; good?: boolean; children?: ReactNode }) {
  return (
    <>
      <div className="mb-5 flex h-10 justify-center" aria-hidden="true">
        {busy ? <Loader2 className="h-9 w-9 animate-spin text-muted-foreground motion-reduce:animate-none" /> : null}
        {good ? <CheckCircle className="h-10 w-10 text-primary" /> : null}
      </div>
      <h1 className="text-balance text-4xl font-medium">{title}</h1>
      <p className="mt-3 text-pretty text-muted-foreground">{body}</p>
      {children ? <div className="mt-8">{children}</div> : null}
    </>
  )
}
