'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { DEFAULT_PERIOD, askedPlan, buyPath } from '@/lib/buy-flow'
import { PLAN_SETTINGS, isBusiness, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { RUN_OUT_LINE, cardFor } from '@/lib/plan-copy'
import { BuyDialog, type OpenBuy } from './buy-dialog'
import { CompareTable } from './compare-table'
import { PeriodSwitch, noteInAddress, periodInAddress } from './period-switch'
import { PlanCards, type BusinessSize } from './plan-cards'
import { TrafficBox } from './traffic-box'

/** The link on a public plan card. Paid plans go to the steps for buying that exact size. */
export function buyLink(plan: MeteredPlan, period: BillingPeriod): { href: string; label: string } {
  return plan === 'free'
    ? { href: '/builder', label: 'Start free' }
    // Yearly goes without saying: a named period skips the offer for people who own Pro for life.
    : { href: buyPath(plan, period === DEFAULT_PERIOD ? null : period), label: `Get ${PLAN_SETTINGS[plan].name}` }
}

/** A plain click opens the pop-up. A new tab or window gets the page at the link. */
const isPlainClick = (event: MouseEvent) => event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

/**
 * Plan finder, plan cards and the comparison table, used by the pricing page. The homepage shows the cards alone.
 * They share one state, so the table's button always buys the Business size and the period picked above.
 */
export function PlanChooser({ full = false, heading, underBox, underCards }: { full?: boolean; heading?: ReactNode; underBox?: ReactNode; underCards?: ReactNode }) {
  const [period, setPeriod] = useState<BillingPeriod>(DEFAULT_PERIOD)
  const [size, setSize] = useState<BusinessSize | null>(null)
  const [fits, setFits] = useState<{ plan: MeteredPlan; label: string } | null>(null)

  const [buying, setBuying] = useState<OpenBuy | null>(null)
  const pressed = useRef<HTMLElement | null>(null)

  useEffect(() => {
    setPeriod(periodInAddress())
    const asked = new URLSearchParams(window.location.search)
    const plan = askedPlan(asked.get('buy'))
    if (!plan) return
    setBuying({ plan, back: asked.get('back') === '1' })
    if (isBusiness(plan)) setSize(plan as BusinessSize)
  }, [])

  function open(event: MouseEvent<HTMLElement>, plan: MeteredPlan) {
    if (!isPlainClick(event)) return
    event.preventDefault()
    pressed.current = event.currentTarget
    setBuying({ plan, back: false })
    noteInAddress({ buy: plan, period })
  }
  const close = useCallback(() => {
    setBuying((was) => {
      // Not every browser gives focus back to a link, and after a reload nothing was pressed yet.
      const button = pressed.current ?? (was && document.querySelector<HTMLElement>(`[data-buy="${was.plan}"]`))
      requestAnimationFrame(() => button?.focus())
      return null
    })
    noteInAddress({ buy: null })
  }, [])

  /** The switch and the pop-up are one choice, so the cards behind it never show another price. */
  function pickPeriod(next: BillingPeriod) {
    setPeriod(next)
    noteInAddress({ period: next })
  }

  function point(plan: MeteredPlan, label: string) {
    setFits({ plan, label })
    setSize(isBusiness(plan) ? (plan as BusinessSize) : null)
  }

  const action = (plan: MeteredPlan) => {
    const { href, label } = buyLink(plan, period)
    return (
      <Button asChild size="lg" variant={cardFor(plan) === (fits ? cardFor(fits.plan) : 'pro_annual') ? 'default' : 'outline'} className="w-full px-3">
        {plan === 'free'
          ? <Link href={href} prefetch={false}>{label}</Link>
          : <Link href={href} prefetch={false} data-buy={plan} aria-haspopup="dialog" onClick={(event) => open(event, plan)}>{label}</Link>}
      </Button>
    )
  }

  return (
    <>
      {heading}
      {full ? <div className="mt-6"><TrafficBox onPlan={point} />{underBox}</div> : null}
      <div>
        <PeriodSwitch period={period} onPeriod={pickPeriod} className="mb-6" />
        <PlanCards
          period={period}
          size={size}
          onSize={setSize}
          // The other Business size, picked by hand, is not the one we named.
          highlight={fits && isBusiness(fits.plan) && size !== fits.plan ? null : fits}
          action={action}
        />
        {/* The pricing page has this in its questions. */}
        {full ? null : (
          <p className="mx-auto mt-6 max-w-3xl text-pretty text-center text-sm text-muted-foreground">
            {RUN_OUT_LINE}
          </p>
        )}
      </div>
      {underCards}
      {full ? <CompareTable className="mt-20 md:mt-28" period={period} size={size} highlight={fits ? cardFor(fits.plan) : 'pro_annual'} action={action} /> : null}
      {buying ? <BuyDialog key={buying.plan} {...buying} period={period} onPeriod={pickPeriod} onClose={close} /> : null}
    </>
  )
}
