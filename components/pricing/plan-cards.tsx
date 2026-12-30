'use client'

import { useId, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Pill } from '@/components/integrations/pill'
import { BUSINESS_SIZES, PLAN_SETTINGS, formatUsd, formatViews, formatViewsShort, type MeteredPlan } from '@/lib/plan-settings'
import { CARD_PLANS, PLAN_FOR, PLAN_INCLUDES, cardFor, overLine, topupLine, type CardPlan } from '@/lib/plan-copy'
import { cn } from '@/lib/utils'

/** Views a day, in round numbers: easier to picture than a month. */
const aDay = (monthly: number): number => Number((monthly / 30.4).toPrecision(1))

export type BusinessSize = (typeof BUSINESS_SIZES)[number]

interface PlanCardsProps {
  /** Chosen size inside the Business card, or null while the visitor hasn't picked one. */
  size: BusinessSize | null
  onSize: (size: BusinessSize) => void
  /** The card to point at, and why. */
  highlight?: { plan: MeteredPlan; label: string } | null
  current?: MeteredPlan | null
  /** The button. Gets the exact plan, size included. */
  action: (plan: MeteredPlan) => ReactNode
  /** Leave the feature lists out where they are shown elsewhere. */
  compact?: boolean
}

/**
 * The same four facts in the same order on every card: price, views, top-up, and what
 * happens when views run out. Rows line up across cards, so they read like a table.
 */
export function PlanCards({ size, onSize, highlight, current, action, compact }: PlanCardsProps) {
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
            label={highlighted ? highlight!.label : isCurrent ? 'Your plan' : null}
            highlighted={highlighted}
            showFrom={card === 'business' && !size}
            sizes={card === 'business' ? <SizeChoice size={plan as BusinessSize} onSize={onSize} current={current} /> : null}
            action={action(plan)}
            compact={compact}
          />
        )
      })}
    </div>
  )
}

function PlanCard({ card, plan, label, highlighted, showFrom, sizes, action, compact }: {
  card: CardPlan
  plan: MeteredPlan
  label: string | null
  highlighted: boolean
  showFrom: boolean
  sizes: ReactNode
  action: ReactNode
  compact?: boolean
}) {
  const settings = PLAN_SETTINGS[plan]
  const includes = PLAN_INCLUDES[card]
  return (
    <article
      id={`plan-${card}`}
      aria-labelledby={`plan-${card}-name`}
      className={cn(
        'mb-4 flex scroll-mt-28 flex-col rounded-lg border bg-card p-6 shadow-sm md:grid md:grid-rows-subgrid',
        compact ? 'md:row-span-7' : 'md:row-span-8',
        ' transition-[border-color,box-shadow] duration-200',
        highlighted ? 'border-primary ring-1 ring-primary' : 'border-border',
      )}
    >
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 id={`plan-${card}-name`} className="text-lg font-medium">{settings.name}</h3>
        {label ? <Pill variant={highlighted ? 'primary' : 'outline'} className="whitespace-nowrap">{label}</Pill> : null}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{PLAN_FOR[card]}</p>

      <p className="mt-5 flex flex-wrap items-baseline self-start gap-x-1.5">
        {showFrom ? <span className="text-sm text-muted-foreground">From</span> : null}
        <span className="font-heading text-4xl font-medium leading-none tracking-[-0.015em] tabular-nums">{formatUsd(settings.yearlyUsd)}</span>
        <span className="text-sm text-muted-foreground">{settings.yearlyUsd ? 'USD a year' : 'no card needed'}</span>
      </p>

      <dl className="contents text-sm">
        <div className="mt-5 border-t border-border pt-5 text-sm">
          {sizes ?? (
            <>
              <dt className="text-muted-foreground">Views a month</dt>
              <dd className="mt-1 text-lg font-medium tabular-nums">{formatViewsShort(settings.monthlyViews)}</dd>
              <dd className="text-muted-foreground tabular-nums">About {formatViews(aDay(settings.monthlyViews))} a day</dd>
            </>
          )}
        </div>
        <div className="mt-4 text-sm">
          <dt className="text-muted-foreground">Need more?</dt>
          <dd className="mt-1 font-medium tabular-nums">{topupLine(plan)}</dd>
          <dd className="text-muted-foreground">They don&apos;t expire.</dd>
        </div>
        <div className="mt-4 text-sm">
          <dt className="text-muted-foreground">If views run out</dt>
          <dd className="mt-1 text-pretty">{overLine(plan)}</dd>
        </div>
      </dl>

      <div className="mt-5">{action}</div>

      {compact ? null : (
        <div className="mt-6 border-t border-border pt-5 text-sm">
          <p className="font-medium">{includes.heading}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {includes.items.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}

/** Both sizes and both prices, always visible. Real radio buttons: arrow keys and screen readers just work. */
function SizeChoice({ size, onSize, current }: { size: BusinessSize; onSize: (size: BusinessSize) => void; current?: MeteredPlan | null }) {
  const name = useId()
  return (
    <fieldset>
      <legend className="text-muted-foreground">Views a month</legend>
      <div className="mt-1.5 grid gap-1.5">
        {BUSINESS_SIZES.map((option) => (
          <label
            key={option}
            className={cn(
              'flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              option === size ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground',
            )}
          >
            <input type="radio" name={name} value={option} checked={option === size} onChange={() => onSize(option)} className="h-4 w-4 shrink-0" />
            <span className="font-medium">{formatViewsShort(PLAN_SETTINGS[option].monthlyViews)}</span>
            <span className="ml-auto text-muted-foreground tabular-nums">
              {current === option ? 'Your size' : formatUsd(PLAN_SETTINGS[option].yearlyUsd)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
