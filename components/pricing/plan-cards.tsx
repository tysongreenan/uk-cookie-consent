'use client'

import { useId, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Pill } from '@/components/integrations/pill'
import { BUSINESS_SIZES, PLAN_SETTINGS, formatUsd, formatViewsShort, yearlyPriceFor, type MeteredPlan } from '@/lib/plan-settings'
import { CARD_PLANS, PLAN_FOR, buttonNote, cardFor, extraUsageInfo, pointsFor, runOutPoint, topupLine, viewsInfo, type CardPlan } from '@/lib/plan-copy'
import { cn } from '@/lib/utils'
import { InfoTip } from './info-tip'

export type BusinessSize = (typeof BUSINESS_SIZES)[number]

/** Where the button sits: 'top' is under the price, 'bottom' is under the features. */
const BUTTON_AT = 'top' as 'top' | 'bottom'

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
  /** The small line under the button. Null where the button isn't for buying. */
  note?: (plan: MeteredPlan) => string | null
}

/** Name, price with its views, button, a thin line, then what the plan does. Rows line up across cards. */
export function PlanCards({ size, onSize, highlight, current, ownsLifetime, action, note = buttonNote }: PlanCardsProps) {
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
            note={note(plan)}
          />
        )
      })}
    </div>
  )
}

function PlanCard({ card, plan, yearlyUsd, label, highlighted, noLimit, sizes, action, note }: {
  card: CardPlan
  plan: MeteredPlan
  yearlyUsd: number
  label: string | null
  highlighted: boolean
  noLimit: boolean
  sizes: ReactNode
  action: ReactNode
  note: string | null
}) {
  const settings = PLAN_SETTINGS[plan]
  const { heading, points, note: footnote } = pointsFor(plan, noLimit)
  const info = noLimit ? null : (
    <InfoTip label={`About views on ${settings.name}`}>
      <p>{viewsInfo(plan)}</p>
      <p className="mt-2">{topupLine(plan)}. {extraUsageInfo(plan)}</p>
    </InfoTip>
  )
  const button = (
    <div key="button" className={BUTTON_AT === 'top' ? 'pb-4 pt-4' : 'pt-5'}>
      {action}
      {note ? <p className="mt-2 text-center text-xs text-muted-foreground">{note}</p> : null}
    </div>
  )
  const features = (
    <div key="features" className={cn('-mx-5 border-t border-border px-5 pt-4 text-sm', BUTTON_AT === 'bottom' && 'mt-5')}>
      <p id={`plan-${card}-has`} className="text-muted-foreground">{heading}</p>
      {points.length ? (
        <ul aria-labelledby={`plan-${card}-has`} className="mt-2.5 flex flex-col gap-2">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 text-pretty">{point}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {footnote ? <p className="mt-2 text-balance pl-6 text-muted-foreground">{footnote}</p> : null}
    </div>
  )
  return (
    <article
      id={`plan-${card}`}
      aria-labelledby={`plan-${card}-name`}
      className={cn(
        'mb-4 flex scroll-mt-24 flex-col rounded-lg border bg-card p-5 shadow-sm transition-colors duration-200 md:row-span-4 md:grid md:grid-rows-subgrid',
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

      <div className="mt-4">
        <p className="flex items-baseline gap-x-1.5 whitespace-nowrap">
          <span className="font-heading text-5xl font-medium leading-none tracking-[-0.02em] tabular-nums" data-price>{formatUsd(yearlyUsd)}</span>
          <span className="text-sm text-muted-foreground">USD a year</span>
        </p>
        <div className="mt-4 flex min-h-11 items-center gap-1">
          {sizes ?? <p className="font-medium">{noLimit ? 'No view limit for you' : `${formatViewsShort(settings.monthlyViews)} views a month`}</p>}
          {sizes ? null : info}
        </div>
        {noLimit ? (sizes ? <p className="mt-1.5 font-medium">No view limit for you</p> : null) : (
          <div className="mt-1.5 text-[0.8125rem] leading-[1.125rem] text-muted-foreground">
            <p>{sizes ? <>Views a month. {topupLine(plan).replace(/ views$/, '')}</> : topupLine(plan)}</p>
            <p>{runOutPoint(plan)} {sizes ? info : null}</p>
          </div>
        )}
      </div>

      {BUTTON_AT === 'top' ? [button, features] : [features, button]}
    </article>
  )
}

/** Both sizes and both prices, always visible. Real radio buttons: arrow keys and screen readers just work. */
function SizeChoice({ size, onSize, current }: { size: BusinessSize; onSize: (size: BusinessSize) => void; current?: MeteredPlan | null }) {
  const name = useId()
  return (
    <fieldset className="relative z-10 min-w-0 flex-1">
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
            <span className="text-sm font-medium">{formatViewsShort(PLAN_SETTINGS[option].monthlyViews)}</span>
            <span className="text-xs tabular-nums">{formatUsd(PLAN_SETTINGS[option].yearlyUsd)}{current === option ? ', yours' : ' a year'}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
