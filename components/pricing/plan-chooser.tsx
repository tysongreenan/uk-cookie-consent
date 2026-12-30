'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PLAN_SETTINGS, formatUsd, isBusiness, planLabelFor, type MeteredPlan } from '@/lib/plan-settings'
import { VIEW_EXPLAINED, cardFor, topupLine } from '@/lib/plan-copy'
import { PlanCards, type BusinessSize } from './plan-cards'
import { TrafficBox } from './traffic-box'

/** The link on a public plan card. Paid plans go to checkout for that exact size. */
export function buyLink(plan: MeteredPlan): { href: string; label: string } {
  return plan === 'free'
    ? { href: '/builder', label: 'Start free' }
    : { href: `/upgrade?plan=${plan}&checkout=1`, label: `Get ${PLAN_SETTINGS[plan].name}` }
}

/** Plan finder and plan cards, used by the pricing page. The homepage shows the cards alone. */
export function PlanChooser({ withTrafficBox = false, heading }: { withTrafficBox?: boolean; heading?: ReactNode }) {
  const [size, setSize] = useState<BusinessSize | null>(null)
  const [fits, setFits] = useState<{ plan: MeteredPlan; label: string } | null>(null)
  const [spoken, setSpoken] = useState('')

  function pickSize(next: BusinessSize) {
    setSize(next)
    setSpoken(`${planLabelFor(next)} a month, ${formatUsd(PLAN_SETTINGS[next].yearlyUsd)} a year. ${topupLine(next)}.`)
  }

  function point(plan: MeteredPlan | null, label = '') {
    setFits(plan && { plan, label })
    setSize(isBusiness(plan) ? (plan as BusinessSize) : null)
  }

  return (
    <>
      {heading}
      {withTrafficBox ? <div className="mt-6"><TrafficBox onPlan={point} /></div> : null}
      <div className={withTrafficBox ? 'mt-4' : ''}>
        <PlanCards
          size={size}
          onSize={pickSize}
          highlight={fits}
          action={(plan) => {
            const { href, label } = buyLink(plan)
            return (
              <Button asChild size="lg" variant={(fits ? cardFor(fits.plan) === cardFor(plan) : plan === 'pro_annual') ? 'default' : 'outline'} className="w-full px-3">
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
