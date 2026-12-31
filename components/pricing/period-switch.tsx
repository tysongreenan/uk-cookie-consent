'use client'

import { useId } from 'react'
import { BOTH_PERIODS, DEFAULT_PERIOD, LEAST_SAVING, PERIOD_NAME, askedPeriod } from '@/lib/buy-flow'
import type { BillingPeriod, MeteredPlan } from '@/lib/plan-settings'
import { cn } from '@/lib/utils'

/** Keeps the switch and the open pop-up in the address, so a reload, or coming back, shows them again. */
export function noteInAddress({ period, buy }: { period?: BillingPeriod; buy?: MeteredPlan | null }) {
  const url = new URL(window.location.href)
  const { searchParams: query } = url
  query.delete('back')
  if (buy) query.set('buy', buy)
  else if (buy === null) query.delete('buy')
  if (period) query.set('period', period)
  if (!query.has('buy') && query.get('period') === DEFAULT_PERIOD) query.delete('period')
  window.history.replaceState(null, '', url)
}

export const periodInAddress = (): BillingPeriod => askedPeriod(new URLSearchParams(window.location.search).get('period')) ?? DEFAULT_PERIOD

/** Above the plan cards: which price they show. Real radio buttons: arrow keys and screen readers just work. */
export function PeriodSwitch({ period, onPeriod, className }: { period: BillingPeriod; onPeriod: (period: BillingPeriod) => void; className?: string }) {
  const name = useId()
  return (
    <fieldset className={cn('mx-auto w-fit min-w-0', className)}>
      <legend className="sr-only">Show prices</legend>
      <div className="flex rounded-md border border-border bg-muted p-0.5">
        {BOTH_PERIODS.map((one) => (
          <label
            key={one}
            className={cn(
              'flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[5px] border px-4 text-sm font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              one === period ? 'border-primary bg-card' : 'border-transparent hover:bg-card/60',
            )}
          >
            <input type="radio" name={name} value={one} checked={one === period} onChange={() => onPeriod(one)} className="sr-only" />
            {PERIOD_NAME[one]}
            {one === 'year' ? <span className="text-xs text-primary">Save {LEAST_SAVING}%+</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
