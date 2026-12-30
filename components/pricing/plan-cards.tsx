'use client'

import { useId, type ReactNode } from 'react'
import { Check, Pause } from 'lucide-react'
import { Pill } from '@/components/integrations/pill'
import { BUSINESS_SIZES, PLAN_SETTINGS, formatUsd, formatViewsShort, yearlyPriceFor, type MeteredPlan } from '@/lib/plan-settings'
import { CARD_PLANS, LIFETIME_BUSINESS_POINTS, PLAN_FOR, PLAN_POINTS, cardFor, extraUsageInfo, runOutPoint, topupLine, viewsInfo, type CardPlan } from '@/lib/plan-copy'
import { cn } from '@/lib/utils'
import { InfoTip } from './info-tip'

export type BusinessSize = (typeof BUSINESS_SIZES)[number]

interface PlanCardsProps {
  /** Chosen size inside the Business card, or null while the visitor hasn't picked one. */
  size: BusinessSize | null
  onSize: (size: BusinessSize) => void
  /** The card to point at, and why. */
  highlight?: { plan: MeteredPlan; label: string } | null
  current?: MeteredPlan | null
  /** Lifetime Pro owners pay less for yearly Pro, and have no view limit on it or on Business. */
  ownsLifetime?: boolean
  /** The button. Gets the exact plan, size included. */
  action: (plan: MeteredPlan) => ReactNode
}

/** Name, price, button, then about five points. Rows line up across cards. */
export function PlanCards({ size, onSize, highlight, current, ownsLifetime, action }: PlanCardsProps) {
  return (
    <div className="-mb-4 grid grid-cols-1 gap-x-4 md:grid-cols-2 xl:grid-cols-4">
      {CARD_PLANS.map((card) => {
        const plan: MeteredPlan = card === 'business' ? (size ?? 'business') : card
        const highlighted = highlight ? cardFor(highlight.plan) === card : false
        const isCurrent = current ? cardFor(current) === card : false
        return (
          <PlanCard
            key={card}
            card={card}
            plan={plan}
            yearlyUsd={yearlyPriceFor(plan, ownsLifetime)}
            label={highlighted ? highlight!.label : isCurrent ? 'Your plan' : null}
            highlighted={highlighted}
            noLimit={Boolean(ownsLifetime) && (card === 'pro_annual' || card === 'business')}
            sizes={card === 'business' ? <SizeChoice size={plan as BusinessSize} onSize={onSize} current={current} /> : null}
            action={action(plan)}
          />
        )
      })}
    </div>
  )
}

function PlanCard({ card, plan, yearlyUsd, label, highlighted, noLimit, sizes, action }: {
  card: CardPlan
  plan: MeteredPlan
  yearlyUsd: number
  label: string | null
  highlighted: boolean
  noLimit: boolean
  sizes: ReactNode
  action: ReactNode
}) {
  const settings = PLAN_SETTINGS[plan]
  const points = noLimit && card === 'business' ? LIFETIME_BUSINESS_POINTS[plan as BusinessSize] : PLAN_POINTS[card]
  return (
    <article
      id={`plan-${card}`}
      aria-labelledby={`plan-${card}-name`}
      className={cn(
        'mb-4 flex scroll-mt-24 flex-col rounded-lg border bg-card p-6 shadow-sm transition-colors duration-200 md:row-span-4 md:grid md:grid-rows-subgrid',
        highlighted ? 'border-primary' : 'border-border',
      )}
    >
      <div>
        <div className="flex min-h-6 items-center justify-between gap-2">
          <h3 id={`plan-${card}-name`} className="text-lg font-medium">{settings.name}</h3>
          {label ? <Pill variant={highlighted ? 'primary' : 'outline'} className="whitespace-nowrap">{label}</Pill> : null}
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">{PLAN_FOR[card]}</p>
      </div>

      <p className="mt-5 flex items-baseline whitespace-nowrap gap-x-1.5">
        <span className="font-heading text-5xl font-medium leading-none tracking-[-0.02em] tabular-nums" data-price>{formatUsd(yearlyUsd)}</span>
        <span className="text-sm text-muted-foreground">{yearlyUsd ? 'USD a year' : 'no card needed'}</span>
      </p>

      <div className="mt-5">{action}</div>

      <div className="mt-5 text-sm">
        {sizes}
        <ul className="flex flex-col gap-2.5">
          {noLimit ? <Point><span className="font-medium">No view limit for you</span></Point> : (
            <>
              <Point>
                <span className="font-medium">{formatViewsShort(settings.monthlyViews)} views a month</span>{' '}
                <InfoTip label={`About views on ${settings.name}`}>{viewsInfo(plan)}</InfoTip>
              </Point>
              <Point>
                {topupLine(plan)}{' '}
                <InfoTip label={`About extra views on ${settings.name}`}>{extraUsageInfo(plan)}</InfoTip>
              </Point>
              <Point icon={settings.whenOver === 'stop' ? Pause : Check}>{runOutPoint(plan)}</Point>
            </>
          )}
          {points.map((point) => <Point key={point}>{point}</Point>)}
        </ul>
      </div>
    </article>
  )
}

function Point({ icon: Icon = Check, children }: { icon?: typeof Check; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', Icon === Check ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
      <span className="min-w-0 text-pretty">{children}</span>
    </li>
  )
}

/** Both sizes and both prices, always visible. Real radio buttons: arrow keys and screen readers just work. */
function SizeChoice({ size, onSize, current }: { size: BusinessSize; onSize: (size: BusinessSize) => void; current?: MeteredPlan | null }) {
  const name = useId()
  return (
    <fieldset className="mb-3">
      <legend className="sr-only">Size: views a month and yearly price</legend>
      <div className="grid grid-cols-2 rounded-md border border-border bg-muted/60 p-0.5">
        {BUSINESS_SIZES.map((option) => (
          <label
            key={option}
            className={cn(
              'flex min-h-10 cursor-pointer flex-col items-center justify-center rounded-[5px] border px-1 py-1 text-center leading-tight transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              option === size ? 'border-primary bg-card' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <input type="radio" name={name} value={option} checked={option === size} onChange={() => onSize(option)} className="sr-only" />
            <span className="font-medium">{formatViewsShort(PLAN_SETTINGS[option].monthlyViews)}</span>
            <span className="text-xs tabular-nums">{formatUsd(PLAN_SETTINGS[option].yearlyUsd)}{current === option ? ', yours' : ' a year'}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
