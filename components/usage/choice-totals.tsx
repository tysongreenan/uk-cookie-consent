'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { ChoiceTotals as Totals } from '@/lib/choice-totals'
import { formatCount, monthName, percentUsed } from '@/lib/usage-copy'

const card = 'rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6'

/** Accepted and declined, this month and the last few. Starter's whole statistics page, and the last card on Pro's. */
export function ChoiceTotals({ expected }: { /** Their own plan has it. Someone in another workspace may see it too, and that only shows once it is there. */ expected: boolean }) {
  const [state, setState] = useState<'loading' | 'error' | 'none' | { refused: string } | Totals>('loading')
  const load = useCallback(async () => {
    setState('loading')
    try {
      const response = await fetch('/api/account/choices')
      if (response.status === 403) {
        const { error, access } = await response.json()
        return setState(access === 'plan' ? 'none' : { refused: error })
      }
      if (!response.ok) throw new Error(`choices ${response.status}`)
      setState(await response.json())
    } catch {
      setState('error')
    }
  }, [])
  useEffect(() => void load(), [load])

  if (state === 'none' || (!expected && (state === 'loading' || state === 'error'))) return null
  if (state === 'loading') return <div role="status" aria-label="Loading accepted and declined"><Skeleton className="h-64 rounded-lg" /></div>
  if (state === 'error') {
    return (
      <div role="alert" className={card}>
        <p className="font-medium">We couldn&apos;t load your totals</p>
        <p className="mt-1 text-sm text-muted-foreground">Your banner isn&apos;t affected. Try again in a moment.</p>
        <Button variant="outline" className="mt-4" onClick={load}>Try again</Button>
      </div>
    )
  }
  if ('refused' in state) return <p className="text-sm text-muted-foreground">{state.refused}</p>

  const { months: [now, ...earlier], about } = state
  const choices = now.accepted + now.declined
  const share = percentUsed(now.accepted, choices)
  const number = (count: number) => formatCount(count, about && count >= 1000)
  return (
    <section className={card} aria-labelledby="choices">
      <h2 id="choices" className="font-medium">Accepted and declined</h2>
      {!choices && !earlier.length ? (
        <p className="mt-2 max-w-[60ch] text-pretty text-sm text-muted-foreground">No choices yet. They show up here once visitors accept or decline your banner.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{monthName(now.month)}, so far</p>
          <dl className="mt-4 flex justify-between gap-6 tabular-nums">
            <Side name="Accepted" count={number(now.accepted)} share={choices ? share : null} dot="bg-primary" />
            <Side name="Declined" count={number(now.declined)} share={choices ? 100 - share : null} dot="bg-foreground/30" right />
          </dl>
          <div aria-hidden="true" className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
            {choices ? <><span className="bg-primary" style={{ width: `${share}%` }} /><span className="flex-1 bg-foreground/30" /></> : <span className="flex-1 bg-foreground/10" />}
          </div>
          {earlier.length ? (
            <table className="mt-6 w-full text-sm">
              <caption className="sr-only">Accepted and declined in earlier months</caption>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th scope="col" className="pb-2 text-left font-normal">Month</th>
                  <th scope="col" className="pb-2 text-right font-normal">Accepted</th>
                  <th scope="col" className="pb-2 text-right font-normal">Declined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {earlier.map(({ month, accepted, declined }) => (
                  <tr key={month}>
                    <th scope="row" className="py-2.5 text-left font-normal">{monthName(month)}</th>
                    <td className="py-2.5 text-right">{number(accepted)}</td>
                    <td className="py-2.5 text-right">{number(declined)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          <p className="mt-4 max-w-[65ch] text-pretty text-sm text-muted-foreground">
            Someone who allows only some cookies counts as accepted.{about ? ' Busy banners report one visitor in 20, so these numbers are close, not exact.' : ''}
          </p>
        </>
      )}
    </section>
  )
}

function Side({ name, count, share, dot, right }: { name: string; count: string; share: number | null; dot: string; right?: boolean }) {
  return (
    <div className={right ? 'text-right' : ''}>
      <dt className={`flex items-center gap-2 text-sm text-muted-foreground ${right ? 'justify-end' : ''}`}><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${dot}`} />{name}</dt>
      <dd className="mt-1 text-3xl font-medium">{count}{share === null ? null : <span className="ml-2 text-base font-normal text-muted-foreground">{share}%</span>}</dd>
    </div>
  )
}
