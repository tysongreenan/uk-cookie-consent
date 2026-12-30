'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PLAN_ORDER, PLAN_SETTINGS, formatUsd, planLabelFor, type MeteredPlan } from '@/lib/plan-settings'
import { VIEW_RANGES, cardFor } from '@/lib/plan-copy'
import type { TrafficAnswer } from '@/lib/traffic-estimate'
import { cn } from '@/lib/utils'

const PROMPT = 'Enter your domain'
/** Longer than this and we say we couldn't tell. */
const GIVE_UP_MS = 5000
// Reserved names: nobody can own these.
const TYPED = [PROMPT, 'your-bakery.example', 'maple-bikes.example', 'northshoredental.example']

/** Types and deletes the prompts. Stands still with reduced motion, and while `paused`. */
function useTyping(paused: boolean): string {
  const [text, setText] = useState(PROMPT)
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setText(PROMPT)
      return
    }
    let word = 0
    let shown = PROMPT.length
    let deleting = true
    let timer = window.setTimeout(step, 2000)
    function step() {
      shown += deleting ? -1 : 1
      setText(TYPED[word].slice(0, shown))
      let wait = deleting ? 35 : 75
      if (deleting && shown === 0) {
        word = (word + 1) % TYPED.length
        deleting = false
        wait = 350
      } else if (!deleting && shown === TYPED[word].length) {
        deleting = true
        wait = 2000
      }
      timer = window.setTimeout(step, wait)
    }
    return () => window.clearTimeout(timer)
  }, [paused])
  return text
}

type Mode = 'domain' | 'views'
interface Result {
  plan: MeteredPlan
  /** What the answer rests on, in the visitor's own terms. */
  basis: string
  unknown?: boolean
}

/**
 * "Find your plan": one field, one answer. The field takes a domain, or, for people who
 * know it, their banner views; switching clears the answer, so there is only ever one.
 */
export function TrafficBox({ onPlan }: { onPlan: (plan: MeteredPlan | null, why?: string) => void }) {
  const id = useId()
  const field = useRef<HTMLInputElement & HTMLSelectElement>(null)
  const latest = useRef(0)
  const [mode, setMode] = useState<Mode>('domain')
  const [domain, setDomain] = useState('')
  const [focused, setFocused] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const typed = useTyping(focused || domain !== '' || mode !== 'domain')

  function clear() {
    // An answer still on its way belongs to the old question.
    latest.current += 1
    setLoading(false)
    setError('')
    if (result) onPlan(null)
    setResult(null)
  }

  function show(next: Result, label: string) {
    setResult(next)
    onPlan(next.plan, label)
  }

  function switchMode() {
    clear()
    setMode(mode === 'domain' ? 'views' : 'domain')
    requestAnimationFrame(() => field.current?.focus())
  }

  async function analyze(event: React.FormEvent) {
    event.preventDefault()
    if (loading || mode !== 'domain') return
    clear()
    const mine = latest.current
    setLoading(true)
    const problem = "We couldn't check that just now. Pick your views instead, or start on Free."
    try {
      const response = await fetch('/api/traffic-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain }),
        signal: AbortSignal.timeout(GIVE_UP_MS),
      })
      const body = (await response.json()) as TrafficAnswer & { error?: string }
      if (mine !== latest.current) return
      if (!response.ok) {
        setError(body.error || problem)
        field.current?.focus()
        return
      }
      show({
        plan: body.plan,
        unknown: body.status === 'unknown',
        basis: body.status === 'unknown'
          ? body.busy
            ? `${body.domain} is one of the 100,000 busiest sites, but we can't tell its banner views. Free counts them and shows which plan fits.`
            : `We can't tell how busy ${body.domain} is. Free counts your real views and shows which plan fits.`
          : `Based on ${body.domain}, an estimate: ${body.title}.`,
      }, body.status === 'unknown' ? 'Start here' : 'Fits your site')
    } catch (failure) {
      const slow = failure instanceof DOMException && failure.name === 'TimeoutError'
      if (mine === latest.current) setError(slow ? "That took too long, so we can't tell. Pick your views instead, or start on Free." : problem)
    } finally {
      if (mine === latest.current) setLoading(false)
    }
  }

  function pickViews(plan: MeteredPlan) {
    setError('')
    const range = VIEW_RANGES[PLAN_ORDER.indexOf(plan)].label.toLowerCase()
    show({ plan, basis: `Based on ${range} banner views a month, the number you picked.` }, 'Fits your views')
  }

  const fieldClass = 'h-11 w-full rounded-full border border-muted-foreground/60 bg-card text-base shadow-sm'
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="grid gap-4 rounded-lg border border-border bg-card px-4 py-3.5 shadow-sm md:grid-cols-[1.15fr_1fr] md:items-center md:gap-8 md:px-6 text-left"
    >
      <form onSubmit={analyze} noValidate>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id={`${id}-title`} className="text-base font-medium">Analyze your web traffic</h2>
          <button type="button" onClick={switchMode} className="relative min-h-6 text-sm text-primary after:absolute after:-inset-2 underline underline-offset-4">
            {mode === 'domain' ? 'I know my views' : 'Use my domain'}
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          {mode === 'domain' ? (
            <>
              <div className="relative min-w-0 flex-1">
                <label htmlFor={`${id}-domain`} className="sr-only">Your website&apos;s domain</label>
                <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input
                  ref={field}
                  id={`${id}-domain`}
                  name="domain"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={253}
                  value={domain}
                  onChange={(e) => { setDomain(e.target.value); if (result || error || loading) clear() }}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={`${id}-answer`}
                  className={cn(fieldClass, 'pl-10 pr-4')}
                />
                {domain === '' ? (
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-10 right-4 flex items-center overflow-hidden whitespace-nowrap text-base text-muted-foreground">
                    {typed}
                    {focused ? null : <span className="ml-px h-4 w-px bg-current motion-safe:animate-pulse" />}
                  </span>
                ) : null}
              </div>
              <Button type="submit" size="lg" aria-disabled={loading}>
                {/* Both labels take part in the width, so the button never changes size. */}
                <span className="grid">
                  <span className={cn('col-start-1 row-start-1', loading && 'invisible')}>Analyze</span>
                  <span className={cn('col-start-1 row-start-1', !loading && 'invisible')}>Checking</span>
                </span>
              </Button>
            </>
          ) : (
            <>
              <label htmlFor={`${id}-views`} className="sr-only">Banner views a month</label>
              <select ref={field} id={`${id}-views`} value={result?.plan ?? ''} onChange={(e) => pickViews(e.target.value as MeteredPlan)} aria-describedby={`${id}-answer`} className={cn(fieldClass, 'px-4')}>
                <option value="" disabled>Banner views a month</option>
                {VIEW_RANGES.map(({ plan, label }) => <option key={plan} value={plan}>{label}</option>)}
              </select>
            </>
          )}
        </div>
      </form>

      {/* The one place an answer appears. It always holds a line or two, so nothing moves. */}
      <div id={`${id}-answer`} role="status" className="flex min-h-[7.25rem] flex-col justify-start border-t border-border pt-3 text-sm md:min-h-[4.5rem] md:justify-center md:border-l md:border-t-0 md:pl-8 md:pt-0">
        {error ? <p className="font-medium text-destructive">{error}</p> : null}
        {!error && loading ? <p className="text-muted-foreground">Checking how busy your site is.</p> : null}
        {!error && !loading && result ? (
          <>
            <p className="text-base font-medium">
              <a href={`#plan-${cardFor(result.plan)}`} className="relative underline decoration-primary after:absolute after:-inset-2.5 decoration-2 underline-offset-4">
                {result.unknown ? 'Start on Free' : `Go with ${planLabelFor(result.plan)}`}
              </a>
              <span className="font-normal text-muted-foreground"> {PLAN_SETTINGS[result.plan].yearlyUsd ? `${formatUsd(PLAN_SETTINGS[result.plan].yearlyUsd)} a year` : '$0'}</span>
            </p>
            <p className="mt-1 text-pretty text-muted-foreground">{result.basis}</p>
          </>
        ) : null}
        {!error && !loading && !result ? (
          <p className="text-pretty text-muted-foreground">
            {mode === 'domain'
              ? "We check it against the world's busiest sites. For most sites, starting on Free tells you more. We don't visit your site or keep the domain."
              : 'Expect fewer banner views than page views: once someone accepts or declines, they stop counting.'}
          </p>
        ) : null}
      </div>
    </section>
  )
}
