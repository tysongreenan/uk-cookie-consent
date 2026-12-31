'use client'

import { useId, useState, type ReactNode } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { PLAN_SETTINGS, formatUsd, formatViewsTiny, shownPrice, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { CARD_PLANS, cardFor, compareGroups, comparePrice, type CardPlan, type CompareRow } from '@/lib/plan-copy'
import { cn } from '@/lib/utils'
import { InfoTip } from './info-tip'
import type { BusinessSize } from './plan-cards'

interface CompareTableProps {
  /** The same as on the cards. */
  period: BillingPeriod
  /** The Business size picked on the card, so both buttons buy the same one. */
  size: BusinessSize | null
  /** The column with the tint. */
  highlight: CardPlan | null
  current?: MeteredPlan | null
  ownsLifetime?: boolean
  /** The same button and small line as on the plan's card. */
  action: (plan: MeteredPlan) => ReactNode
  note?: (plan: MeteredPlan) => string | null
  className?: string
}

/** Fades down into the card colour behind it. Written out twice, because Tailwind needs whole class names. */
const TINT = 'bg-[linear-gradient(180deg,hsl(var(--primary)/0.16),transparent)]'
const TINT_COLUMN = 'md:bg-[linear-gradient(180deg,hsl(var(--primary)/0.16),transparent)]'

/** Every other row is a rounded bar, inset from the box. It is drawn behind the cells, one piece per cell. */
const BAR = "relative isolate before:absolute before:inset-y-0 before:-z-10 before:bg-muted before:content-['']"

/** All plans side by side. Four columns don't fit a phone, so there you pick the plan to look at. */
export function CompareTable({ period, size, highlight, current, ownsLifetime, action, note, className }: CompareTableProps) {
  const [picked, setPicked] = useState<CardPlan | null>(null)
  const shown = picked ?? highlight ?? (current ? cardFor(current) : 'pro_annual')

  const head = (card: CardPlan) => {
    const plan = card === 'business' ? (size ?? 'business') : card
    const line = note?.(plan)
    // Both Business prices, until a size is picked: then the one this button buys.
    const { price, line: priceLine } = card === 'business' && size
      ? { price: formatUsd(shownPrice(size, period, ownsLifetime).usd), line: `USD a ${period}, ${formatViewsTiny(PLAN_SETTINGS[size].monthlyViews)} views` }
      : comparePrice(card, period, ownsLifetime)
    return (
      <>
        <p className="text-lg font-medium leading-6">{PLAN_SETTINGS[plan].name}</p>
        <p className="mt-1.5 whitespace-nowrap font-medium tabular-nums">{price}</p>
        <p className="text-sm text-muted-foreground">{priceLine}</p>
        {/* Narrow columns: a long label takes two lines instead of running out of its button. */}
        <div className="mt-3 [&>*]:h-auto [&>*]:min-h-11 [&>*]:whitespace-normal [&>*]:py-1.5 [&>*]:text-sm [&>*]:leading-tight">{action(plan)}</div>
        {line ? <p className="mt-2 text-balance text-xs text-muted-foreground">{line}</p> : null}
      </>
    )
  }

  return (
    <section className={className} aria-labelledby="compare">
      <h2 id="compare" className="mb-6 text-center text-3xl font-medium md:mb-10 md:text-4xl">Compare plans</h2>
      <PlanPicker shown={shown} onPick={setPicked} />
      <div className="rounded-lg border border-border bg-card pb-4">
        <div className={cn('rounded-t-lg border-b border-border p-5 text-center md:hidden', shown === highlight && TINT)}>{head(shown)}</div>
        <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
          <caption className="sr-only">What each plan includes</caption>
          <colgroup>
            <col className="w-[58%] md:w-[24%]" />
            {CARD_PLANS.map((card, i) => <col key={card} className={cn('md:w-[19%]', i === 0 && 'w-[42%]')} />)}
          </colgroup>
          <thead className="md:[@media(min-height:44rem)]:sticky md:[@media(min-height:44rem)]:top-0 md:[@media(min-height:44rem)]:z-20">
            <tr>
              <td className="rounded-tl-lg md:border-b md:border-border md:bg-card" />
              {CARD_PLANS.map((card, i) => (
                <th
                  key={card}
                  scope="col"
                  abbr={PLAN_SETTINGS[card].name}
                  className={cn(
                    'p-0 text-center align-top font-normal md:table-cell md:border-b md:border-border md:bg-card',
                    card !== shown && 'hidden',
                    i > 0 && 'md:border-l',
                    i === CARD_PLANS.length - 1 && 'md:rounded-tr-lg',
                    card === highlight && TINT_COLUMN,
                  )}
                >
                  <span className="sr-only md:hidden">{PLAN_SETTINGS[card].name}</span>
                  <div className="hidden px-2 py-5 md:block lg:px-5">{head(card)}</div>
                </th>
              ))}
            </tr>
          </thead>
          {compareGroups(period, ownsLifetime).map(({ title, rows }, g) => (
            <tbody key={title}>
              <tr>
                <th scope="rowgroup" colSpan={CARD_PLANS.length + 1} className="px-3 pb-3 pt-0 md:px-4">
                  <div className={cn('px-2 pt-6 text-base font-medium text-primary md:px-3 md:pt-8', g > 0 && 'mt-5 border-t border-border')}>{title}</div>
                </th>
              </tr>
              {rows.map((row, r) => {
                const bar = r % 2 === 1
                return (
                  <tr key={row.label}>
                    <th scope="row" className={cn('py-3.5 pl-5 pr-3 align-middle font-medium md:pl-7', bar && `${BAR} before:left-3 before:right-0 before:rounded-l-md md:before:left-4`)}>
                      <RowLabel row={row} />
                    </th>
                    {CARD_PLANS.map((card, i) => (
                      <td
                        key={card}
                        className={cn(
                          'py-3.5 pl-2 pr-5 align-middle tabular-nums md:table-cell md:pr-2 lg:pl-5',
                          card !== shown && 'hidden',
                          bar && `${BAR} before:left-0 before:right-3 before:rounded-r-md`,
                          bar && (i === CARD_PLANS.length - 1 ? 'md:before:right-4' : 'md:before:right-0 md:before:rounded-none'),
                          i === CARD_PLANS.length - 1 && 'md:pr-5',
                        )}
                      >
                        <CellValue value={row.cells[card]} />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}

/** The icon stays on the line of the last word. */
function RowLabel({ row: { label, info } }: { row: CompareRow }) {
  if (!info) return label
  const cut = label.lastIndexOf(' ') + 1
  return <>{label.slice(0, cut)}<span className="whitespace-nowrap">{label.slice(cut)} <InfoTip label="More info">{info}</InfoTip></span></>
}

function CellValue({ value }: { value: string | boolean }) {
  if (typeof value === 'string') return value
  const Icon = value ? CheckCircle2 : XCircle
  return (
    <>
      <Icon className={cn('h-5 w-5', value ? 'text-primary' : 'text-muted-foreground')} strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only">{value ? 'Included' : 'Not included'}</span>
    </>
  )
}

/** Phones only. Stays at the top while the table scrolls. Real radio buttons: arrow keys and screen readers just work. */
function PlanPicker({ shown, onPick }: { shown: CardPlan; onPick: (card: CardPlan) => void }) {
  const name = useId()
  return (
    <fieldset className="sticky top-0 z-20 -mx-1 mb-2 min-w-0 bg-background px-1 py-2 md:hidden">
      <legend className="sr-only">Plan to look at</legend>
      <div className="grid grid-cols-4 rounded-md border border-border bg-muted p-0.5">
        {CARD_PLANS.map((card) => (
          <label
            key={card}
            className={cn(
              'flex min-h-11 cursor-pointer items-center justify-center rounded-[5px] border text-sm font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              card === shown ? 'border-primary bg-card' : 'border-transparent text-muted-foreground',
            )}
          >
            <input type="radio" name={name} value={card} checked={card === shown} onChange={() => onPick(card)} className="sr-only" />
            {PLAN_SETTINGS[card].name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
