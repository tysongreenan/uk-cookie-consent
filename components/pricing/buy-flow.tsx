'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { ArrowLeft, Check, Loader2 } from 'lucide-react'
import { Pill } from '@/components/integrations/pill'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useCheckout } from '@/components/usage/use-checkout'
import type { useUsage } from '@/components/usage/use-usage'
import { DEFAULT_PERIOD, LEFT_NOTE, buyPath, choicePoints, offerFor, planNote, pricingBackPath, yearSaving } from '@/lib/buy-flow'
import { formatUsd, planLabelFor, priceOf, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { cn } from '@/lib/utils'
import { AccountStep } from './account-step'

const PERIOD_NAME: Record<BillingPeriod, string> = { month: 'Monthly', year: 'Yearly' }
const BOTH: BillingPeriod[] = ['month', 'year']

interface BuyFlowProps {
  plan: MeteredPlan
  /** Picked before: kept over a reload, signing in with Google and going back from Stripe. */
  period?: BillingPeriod | null
  onPeriod?: (period: BillingPeriod) => void
  /** They just signed in: go straight on to the payment page. */
  pay?: boolean
  /** They came back from the payment page without paying. */
  back?: boolean
  /** In the pop-up on the pricing page, or on a page of its own. */
  inPopup?: boolean
  usage: ReturnType<typeof useUsage>
  titleId?: string
}

// Some browsers refuse storage in private windows: then the line just doesn't show.
const note = (text: string) => { try { sessionStorage.setItem(LEFT_NOTE, text) } catch { /* no storage */ } }
const noted = () => { try { return sessionStorage.getItem(LEFT_NOTE) } catch { return null } }

/** Month or year, then an account if there is none yet, then Stripe. */
export function BuyFlow({ plan, period: picked, onPeriod, pay = false, back = false, inPopup = false, usage, titleId }: BuyFlowProps) {
  const { status } = useSession()
  const { buy, opening, error, clear } = useCheckout()
  const [chosen, setChosen] = useState<BillingPeriod>(picked ?? DEFAULT_PERIOD)
  const [step, setStep] = useState<'choice' | 'account'>(pay && picked ? 'account' : 'choice')
  const [paying, setPaying] = useState(pay && Boolean(picked))
  const [cameBack, setCameBack] = useState(back)
  const [leftWith, setLeftWith] = useState<string | null>(null)
  const title = useRef<HTMLHeadingElement>(null)

  const signedIn = status === 'authenticated'
  const offer = signedIn && usage.status === 'ready' ? offerFor(usage.answer, plan) : null
  const periods = offer?.kind === 'choose' ? offer.periods : BOTH
  const period = periods.includes(chosen) ? chosen : periods[0]

  const left = useRef(false)
  const open = () => buy(
    { plan, period, ...(inPopup ? { from: 'pricing' as const } : {}) },
    // Going back in the browser then shows the choice again, not the payment page.
    () => {
      left.current = true
      if (usage.status === 'ready') note(planNote(usage.answer))
      window.history.replaceState(null, '', inPopup ? pricingBackPath({ plan, period }) : buyPath(plan, period, 'back'))
    },
  )

  // Just signed in or signed up. Someone who already pays sees what it costs today first.
  useEffect(() => {
    if (!paying) return
    if (status === 'unauthenticated') setPaying(false)
    if (!offer) return
    setPaying(false)
    setStep('choice')
    // So a reload doesn't open it again by itself.
    if (pay) window.history.replaceState(null, '', buyPath(plan, period))
    if (offer.kind === 'choose' && !offer.moving) void open()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paying, status, offer?.kind])

  // Back from Stripe, some browsers show this page as it was when they left it.
  const { retry } = usage
  useEffect(() => {
    const shown = (event: PageTransitionEvent) => {
      // Back from Google is not back from paying: leave the form as it was.
      if (!event.persisted || !left.current) return
      left.current = false
      setPaying(false)
      setStep('choice')
      setCameBack(true)
      setLeftWith(noted())
      retry()
    }
    window.addEventListener('pageshow', shown)
    return () => window.removeEventListener('pageshow', shown)
  }, [retry])

  useEffect(() => { if (cameBack) setLeftWith(noted()) }, [cameBack])
  const nothingCharged = cameBack && usage.status === 'ready' && leftWith === planNote(usage.answer)

  const failed = signedIn && usage.status === 'error'
  const view = error || failed ? 'failed'
    : opening || paying ? 'opening'
      : offer?.kind === 'no' ? 'no'
        : status === 'loading' || (signedIn && !offer) ? 'loading'
          : !signedIn && step === 'account' ? 'account' : 'choice'

  // What was pressed is gone, so put people at the start of what replaced it.
  const shown = useRef(view)
  useEffect(() => {
    if (shown.current !== view && view !== 'loading') title.current?.focus({ preventScroll: true })
    shown.current = view
  }, [view])

  const Title = inPopup ? 'h2' : 'h1'
  const price = `${formatUsd(priceOf(plan, period))} USD a ${period}`
  return (
    <div>
      <Title ref={title} id={titleId} tabIndex={-1} className={cn('pr-12 font-medium outline-none', inPopup ? 'text-2xl' : 'text-3xl sm:text-4xl')}>{planLabelFor(plan)}</Title>

      {view === 'choice' || view === 'loading' ? (
        <>
          {nothingCharged && view === 'choice' ? <p role="status" className="mt-2 text-muted-foreground">Nothing was charged. Your pick is still here.</p> : null}
          {view === 'loading' ? <div role="status" aria-label="Loading your plan" className="mt-5 grid gap-3"><Skeleton className="h-32" /><Skeleton className="h-32" /></div> : (
            <Choice
              plan={plan}
              periods={periods}
              period={period}
              onPick={(next) => { setChosen(next); onPeriod?.(next) }}
              pointsOf={(one) => choicePoints(plan, one, offer?.kind === 'choose' ? { noLimit: offer.noLimit, today: offer.today[one] } : {})}
            />
          )}
          <Button size="lg" className="mt-5 w-full" aria-disabled={view === 'loading'} onClick={() => { if (offer) void open(); else if (view === 'choice') setStep('account') }}>
            {signedIn ? 'Continue to payment' : 'Continue'}
          </Button>
          <p className="mt-3 text-center text-sm text-muted-foreground">US dollars, before tax.</p>
        </>
      ) : null}

      {view === 'account' ? (
        <>
          <p className="mt-1.5 flex items-center gap-2 text-muted-foreground">
            {price}
            <button type="button" onClick={() => setStep('choice')} className="-my-3 min-h-11 px-1 text-sm text-primary underline underline-offset-4">Change</button>
          </p>
          <AccountStep googleReturn={buyPath(plan, period, 'pay')} onSignedIn={() => setPaying(true)} />
        </>
      ) : null}

      {view === 'opening' ? (
        <div role="status" className="flex min-h-64 flex-col items-center justify-center gap-4 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
          <div>
            <p className="font-medium">Opening the payment page</p>
            <p className="mt-1 text-sm text-muted-foreground">{price}</p>
          </div>
        </div>
      ) : null}

      {view === 'failed' ? (
        <Stopped alert body={error || "We couldn't load your plan. Nothing was charged. Please try again."}>
          <Button size="lg" className="w-full" onClick={failed ? retry : () => void open()}>Try again</Button>
          {failed ? null : <Button size="lg" variant="ghost" className="w-full" onClick={clear}><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />Back</Button>}
        </Stopped>
      ) : null}

      {view === 'no' && offer?.kind === 'no' ? (
        <Stopped heading={offer.title} body={offer.body}>
          {offer.link ? <Button size="lg" asChild className="w-full"><Link href={offer.link.href}>{offer.link.label}</Link></Button> : null}
        </Stopped>
      ) : null}
    </div>
  )
}

function Stopped({ heading, body, alert, children }: { heading?: string; body: string; alert?: boolean; children: ReactNode }) {
  return (
    <div className="mt-4">
      {heading ? <p className="font-medium">{heading}</p> : null}
      <p role={alert ? 'alert' : undefined} className="mt-1 text-pretty text-muted-foreground">{body}</p>
      <div className="mt-6 grid gap-2 empty:hidden">{children}</div>
    </div>
  )
}

/** Real radio buttons: arrow keys and screen readers just work. With one way to pay there is nothing to pick. */
function Choice({ plan, periods, period, onPick, pointsOf }: { plan: MeteredPlan; periods: BillingPeriod[]; period: BillingPeriod; onPick: (period: BillingPeriod) => void; pointsOf: (period: BillingPeriod) => string[] }) {
  const id = useId()
  return (
    <fieldset className="mt-5 grid min-w-0 gap-3">
      <legend className="sr-only">How to pay</legend>
      {periods.map((one) => {
        const row = (
          <>
            <span className="text-lg font-medium">{PERIOD_NAME[one]}</span>
            {one === 'year' && periods.length > 1 ? <Pill variant="primary" className="whitespace-nowrap">Save {yearSaving(plan)}%</Pill> : null}
            <span className="ml-auto whitespace-nowrap text-right">
              <span className="text-xl font-medium tabular-nums">{formatUsd(priceOf(plan, one))}</span>{' '}
              <span className="text-sm text-muted-foreground">a {one}</span>
            </span>
          </>
        )
        return (
          <div
            key={one}
            className={cn(
              'relative rounded-lg border p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              one === period ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground',
            )}
          >
            {periods.length > 1 ? (
              // The label reaches over the whole box, so any spot in it picks this one.
              <label className="flex cursor-pointer items-center gap-2.5 after:absolute after:inset-0">
                <input type="radio" name={id} value={one} checked={one === period} onChange={() => onPick(one)} aria-describedby={`${id}-${one}`} className="h-5 w-5 shrink-0 cursor-pointer accent-[hsl(var(--primary))] outline-none" />
                {row}
              </label>
            ) : <p className="flex items-center gap-2.5">{row}</p>}
            <ul id={`${id}-${one}`} className={cn('mt-2.5 grid gap-1.5 text-sm text-muted-foreground', periods.length > 1 && 'pl-[1.875rem]')}>
              {pointsOf(one).map((text) => (
                <li key={text} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 text-pretty">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </fieldset>
  )
}
