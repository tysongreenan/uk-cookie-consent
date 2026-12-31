'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PLAN_SETTINGS, isBusiness, type MeteredPlan } from '@/lib/plan-settings'
import { RUN_OUT_LINE, cardFor } from '@/lib/plan-copy'
import { CompareTable } from './compare-table'
import { PlanCards, type BusinessSize } from './plan-cards'
import { TrafficBox } from './traffic-box'

/** The link on a public plan card. Paid plans go to checkout for that exact size. */
export function buyLink(plan: MeteredPlan): { href: string; label: string } {
  return plan === 'free'
    ? { href: '/builder', label: 'Start free' }
    : { href: `/upgrade?plan=${plan}&checkout=1`, label: `Get ${PLAN_SETTINGS[plan].name}` }
}

/**
 * Plan finder, plan cards and the comparison table, used by the pricing page. The homepage shows the cards alone.
 * They share one state, so the table's button always buys the Business size picked on the card.
 */
export function PlanChooser({ full = false, heading, underCards }: { full?: boolean; heading?: ReactNode; underCards?: ReactNode }) {
  const [size, setSize] = useState<BusinessSize | null>(null)
  const [fits, setFits] = useState<{ plan: MeteredPlan; label: string } | null>(null)

  function point(plan: MeteredPlan | null, label = '') {
    setFits(plan && { plan, label })
    setSize(isBusiness(plan) ? (plan as BusinessSize) : null)
  }

  const action = (plan: MeteredPlan) => {
    const { href, label } = buyLink(plan)
    return (
      <Button asChild size="lg" variant={cardFor(plan) === (fits ? cardFor(fits.plan) : 'pro_annual') ? 'default' : 'outline'} className="w-full px-3">
        <Link href={href} prefetch={false}>{label}</Link>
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
    </>
  )
}
