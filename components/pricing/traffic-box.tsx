'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PLAN_ORDER, PLAN_SETTINGS, type MeteredPlan } from '@/lib/plan-settings'
import { VIEW_RANGES, cardFor } from '@/lib/plan-copy'
import type { TrafficAnswer } from '@/lib/traffic-estimate'
import { cn } from '@/lib/utils'

const PROMPT = 'Enter your domain'
/** Longer than this and we ask them to try again. */
const GIVE_UP_MS = 5000
// Reserved names: nobody can own these.
const TYPED = [PROMPT, 'my-bakery.example', 'maplebikes.example', 'oak-dental.example']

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
  const [result, setResult] = useState<TrafficAnswer | null>(null)
  const typed = useTyping(focused || domain !== '' || mode !== 'domain')

  function clear() {
    // An answer still on its way belongs to the old question.
    latest.current += 1
    setLoading(false)
    setError('')
    if (result) onPlan(null)
    setResult(null)
  }

  function show(next: TrafficAnswer, label: string) {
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
    const problem = "That didn't work just now. Try again, or pick your views instead."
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
      show(body, 'Fits your site')
    } catch {
      if (mine === latest.current) setError(problem)
    } finally {
      if (mine === latest.current) setLoading(false)
    }
  }

  function pickViews(plan: MeteredPlan) {
    setError('')
    const range = VIEW_RANGES[PLAN_ORDER.indexOf(plan)].label.toLowerCase()
    show({ plan, title: `${PLAN_SETTINGS[plan].name} fits.`, basis: `For ${range} banner views a month.` }, 'Fits your views')
  }

  const fieldClass = 'h-11 w-full rounded-full border border-muted-foreground/60 bg-card text-base shadow-sm'
  return (
    <section aria-labelledby={`${id}-title`} className="text-left">
      <form
        onSubmit={analyze}
        noValidate
        className="grid gap-x-8 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 shadow-sm md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:px-6"
      >
        <div className="flex items-baseline justify-between gap-x-4 md:flex-col md:justify-start">
          <h2 id={`${id}-title`} className="text-base font-medium">Analyze your web traffic</h2>
          <button type="button" onClick={switchMode} className="relative min-h-6 shrink-0 text-sm text-primary underline underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-1">
            {mode === 'domain' ? 'View Calculator' : 'Use my domain'}
          </button>
        </div>
        <div className="flex gap-2">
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
                  enterKeyHint="go"
                  maxLength={300}
                  value={domain}
                  onChange={(e) => { setDomain(e.target.value); if (result || error || loading) clear() }}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={`${id}-answer`}
                  className={cn(fieldClass, 'pl-10 pr-2 sm:pr-4')}
                />
                {domain === '' ? (
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-10 right-2 sm:right-4 flex items-center overflow-hidden whitespace-nowrap text-base text-muted-foreground">
                    {typed}
                    {focused ? null : <span className="ml-px h-4 w-px bg-current motion-safe:animate-pulse" />}
                  </span>
                ) : null}
              </div>
              <Button type="submit" size="lg" aria-disabled={loading} className="px-4 sm:px-6">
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

      {/* The one place an answer appears: the space above the cards. It is always this tall, so nothing moves. */}
      <div id={`${id}-answer`} role="status" className="flex min-h-20 min-[360px]:min-h-16 items-center justify-center py-1 text-center text-sm md:min-h-12 md:text-base">
        {loading ? <p className="sr-only">Checking</p> : null}
        {error ? <p className="text-pretty font-medium text-destructive">{error}</p> : null}
        {!error && result ? (
          <p className="text-pretty text-muted-foreground">
            <a href={`#plan-${cardFor(result.plan)}`} className="relative font-medium text-foreground underline decoration-primary decoration-2 underline-offset-4 after:absolute after:-inset-2.5">{result.title}</a>{' '}
            {result.basis}
          </p>
        ) : null}
      </div>
    </section>
  )
}
