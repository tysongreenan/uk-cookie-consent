'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PLAN_SETTINGS, formatUsd, isBusiness, planLabelFor, type MeteredPlan } from '@/lib/plan-settings'
import { VIEW_EXPLAINED, topupLine } from '@/lib/plan-copy'
import { PlanCards, type BusinessSize } from './plan-cards'
import { TrafficBox } from './traffic-box'

/** The link on a public plan card. Paid plans go to checkout for that exact size. */
export function buyLink(plan: MeteredPlan): { href: string; label: string } {
  return plan === 'free'
    ? { href: '/builder', label: 'Start free' }
    : { href: `/upgrade?plan=${plan}&checkout=1`, label: `Get ${PLAN_SETTINGS[plan].name}, ${formatUsd(PLAN_SETTINGS[plan].yearlyUsd)} a year` }
}

/** Traffic box and plan cards, used by the pricing page. The homepage shows the cards alone. */
export function PlanChooser({ withTrafficBox = false }: { withTrafficBox?: boolean }) {
  const [size, setSize] = useState<BusinessSize | null>(null)
  const [fits, setFits] = useState<MeteredPlan | null>(null)
  const [spoken, setSpoken] = useState('')

  function pickSize(next: BusinessSize) {
    setSize(next)
    setSpoken(`${planLabelFor(next)} a month, ${formatUsd(PLAN_SETTINGS[next].yearlyUsd)} a year. ${topupLine(next)}.`)
  }

  function point(plan: MeteredPlan) {
    setFits(plan)
    setSize(isBusiness(plan) ? (plan as BusinessSize) : null)
  }

  return (
    <>
      {withTrafficBox ? <TrafficBox onPlan={point} /> : null}
      <div className={withTrafficBox ? 'mt-14' : ''}>
        {withTrafficBox ? <h2 className="mb-6 text-center text-3xl font-medium sm:text-4xl">Plans and prices</h2> : null}
        <PlanCards
          size={size}
          onSize={pickSize}
          highlight={fits ? { plan: fits, label: 'Fits your site' } : null}
          action={(plan) => {
            const { href, label } = buyLink(plan)
            return (
              <Button asChild size="lg" variant={fits === plan || (!fits && plan === 'pro_annual') ? 'default' : 'outline'} className="w-full px-3">
                <Link href={href} prefetch={false}>{label}</Link>
              </Button>
            )
          }}
        />
        <p className="sr-only" aria-live="polite">{spoken}</p>
        <p className="mx-auto mt-6 max-w-3xl text-pretty text-center text-sm text-muted-foreground">
          {VIEW_EXPLAINED} Views start again on the 1st of each month. Prices are in US dollars, before tax.
        </p>
      </div>
    </>
  )
}
