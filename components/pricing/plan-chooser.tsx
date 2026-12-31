'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { DEFAULT_PERIOD, askedPeriod, askedPlan, buyPath } from '@/lib/buy-flow'
import { PLAN_SETTINGS, isBusiness, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { RUN_OUT_LINE, cardFor } from '@/lib/plan-copy'
import { BuyDialog, type OpenBuy } from './buy-dialog'
import { CompareTable } from './compare-table'
import { PlanCards, type BusinessSize } from './plan-cards'
import { TrafficBox } from './traffic-box'

/** The link on a public plan card. Paid plans go to the steps for buying that exact size. */
export function buyLink(plan: MeteredPlan): { href: string; label: string } {
  return plan === 'free'
    ? { href: '/builder', label: 'Start free' }
    : { href: buyPath(plan), label: `Get ${PLAN_SETTINGS[plan].name}` }
}

/** Keeps the open pop-up in the address, so a reload or going back shows it again. */
function noteInAddress(buy: { plan: MeteredPlan; period: BillingPeriod } | null) {
  const url = new URL(window.location.href)
  for (const name of ['buy', 'period', 'back']) url.searchParams.delete(name)
  if (buy) {
    url.searchParams.set('buy', buy.plan)
    url.searchParams.set('period', buy.period)
  }
  window.history.replaceState(null, '', url)
}

/** A plain click opens the pop-up. A new tab or window gets the page at the link. */
const isPlainClick = (event: MouseEvent) => event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

/**
 * Plan finder, plan cards and the comparison table, used by the pricing page. The homepage shows the cards alone.
 * They share one state, so the table's button always buys the Business size picked on the card.
 */
export function PlanChooser({ full = false, heading, underCards }: { full?: boolean; heading?: ReactNode; underCards?: ReactNode }) {
  const [size, setSize] = useState<BusinessSize | null>(null)
  const [fits, setFits] = useState<{ plan: MeteredPlan; label: string } | null>(null)

  const [buying, setBuying] = useState<OpenBuy | null>(null)
  const pressed = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search)
    const plan = askedPlan(asked.get('buy'))
    if (!plan) return
    setBuying({ plan, period: askedPeriod(asked.get('period')), back: asked.get('back') === '1' })
    if (isBusiness(plan)) setSize(plan as BusinessSize)
  }, [])

  function open(event: MouseEvent<HTMLElement>, plan: MeteredPlan) {
    if (!isPlainClick(event)) return
    event.preventDefault()
    pressed.current = event.currentTarget
    setBuying({ plan, period: null, back: false })
    noteInAddress({ plan, period: DEFAULT_PERIOD })
  }
  const close = useCallback(() => {
    setBuying((was) => {
      // Not every browser gives focus back to a link, and after a reload nothing was pressed yet.
      const button = pressed.current ?? (was && document.querySelector<HTMLElement>(`[data-buy="${was.plan}"]`))
      requestAnimationFrame(() => button?.focus())
      return null
    })
    noteInAddress(null)
  }, [])

  function point(plan: MeteredPlan | null, label = '') {
    setFits(plan && { plan, label })
    setSize(isBusiness(plan) ? (plan as BusinessSize) : null)
  }

  const action = (plan: MeteredPlan) => {
    const { href, label } = buyLink(plan)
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
      {full ? <div className="mt-6"><TrafficBox onPlan={point} /></div> : null}
      <div>
        <PlanCards
          size={size}
          onSize={setSize}
          highlight={fits}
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
      {full ? <CompareTable className="mt-20 md:mt-28" size={size} highlight={fits ? cardFor(fits.plan) : 'pro_annual'} action={action} /> : null}
      {buying ? <BuyDialog key={buying.plan} {...buying} onPeriod={(period) => noteInAddress({ plan: buying.plan, period })} onClose={close} /> : null}
    </>
  )
}
