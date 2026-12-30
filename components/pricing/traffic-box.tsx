'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PLAN_SETTINGS, formatUsd, planLabelFor, type MeteredPlan } from '@/lib/plan-settings'
import { VIEW_RANGES, cardFor } from '@/lib/plan-copy'
import type { TrafficAnswer } from '@/lib/traffic-estimate'
import { cn } from '@/lib/utils'

const PROMPT = 'Enter your domain'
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

export function TrafficBox({ onPlan }: { onPlan: (plan: MeteredPlan) => void }) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [domain, setDomain] = useState('')
  const [focused, setFocused] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [answer, setAnswer] = useState<TrafficAnswer | null>(null)
  const [range, setRange] = useState<MeteredPlan | null>(null)
  const typed = useTyping(focused || domain !== '')

  async function analyze(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    setError('')
    setAnswer(null)
    setRange(null)
    setLoading(true)
    try {
      const response = await fetch('/api/traffic-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain }),
      })
      const body = await response.json()
      if (!response.ok) {
        setError(body.error || "We couldn't check that just now. Pick a range below instead.")
        input.current?.focus()
        return
      }
      setAnswer(body)
      if (body.plan) onPlan(body.plan)
    } catch {
      setError("We couldn't check that just now. Pick a range below instead.")
    } finally {
      setLoading(false)
    }
  }

  function pickRange(plan: MeteredPlan) {
    setRange(plan)
    setAnswer(null)
    setError('')
    onPlan(plan)
  }

  const plan = answer?.plan ?? range
  return (
    <div className="mx-auto w-full max-w-2xl text-left">
      <form onSubmit={analyze} noValidate>
        <label htmlFor={`${id}-domain`} className="block text-sm font-medium">Your website&apos;s domain</label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              ref={input}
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
              onChange={(e) => setDomain(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              className="h-14 w-full rounded-full border border-muted-foreground/60 bg-card pl-12 pr-5 text-base shadow-sm sm:text-lg"
            />
            {domain === '' ? (
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-12 right-5 flex items-center overflow-hidden whitespace-nowrap text-base text-muted-foreground sm:text-lg">
                {typed}
                {focused ? null : <span className="ml-px h-5 w-px bg-current motion-safe:animate-pulse" />}
              </span>
            ) : null}
          </div>
          <Button type="submit" size="lg" className="h-14 px-8 text-base" aria-disabled={loading}>
            {/* Both labels take part in the width, so the button never changes size. */}
            <span className="grid">
              <span className={cn('col-start-1 row-start-1', loading && 'invisible')}>Analyze</span>
              <span className={cn('col-start-1 row-start-1', !loading && 'invisible')}>Checking</span>
            </span>
          </Button>
        </div>
      </form>

      {/* Fixed room for the answer, so the cards below never move. */}
      <div className="mt-4 min-h-[11.5rem] sm:min-h-[9rem]" role="status">
        {error ? <p id={`${id}-error`} className="text-sm font-medium text-destructive">{error}</p> : null}
        {!error && loading ? <p className="text-sm text-muted-foreground">Looking your site up in Chrome&apos;s list of popular sites.</p> : null}
        {!error && !loading && (answer || range) ? (
          <div className="rounded-lg border border-border bg-card p-4">
            {answer?.sample ? (
              <p className="mb-2 text-sm font-medium text-destructive">Sample data: this answer is made up. The real lookup isn&apos;t connected yet.</p>
            ) : null}
            <p className="font-medium">{answer ? answer.title : `${planLabelFor(range!)} fits that size.`}</p>
            {answer ? <p className="mt-1 text-sm text-muted-foreground">{answer.detail}</p> : null}
            {plan ? (
              <p className="mt-2 text-sm">
                <a href={`#plan-${cardFor(plan)}`} className="font-medium text-primary underline underline-offset-4">
                  {answer?.status === 'unknown' ? 'Start on Free' : `See ${planLabelFor(plan)}`}
                </a>
                <span className="text-muted-foreground"> · {PLAN_SETTINGS[plan].yearlyUsd ? `${formatUsd(PLAN_SETTINGS[plan].yearlyUsd)} USD a year` : 'costs nothing'}</span>
              </p>
            ) : null}
          </div>
        ) : null}
        {!error && !loading && !answer && !range ? (
          <p className="text-sm text-muted-foreground">You get a rough size and the plan that fits. We don&apos;t visit your site, or keep the domain.</p>
        ) : null}
      </div>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Already know your views a month?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {VIEW_RANGES.map(({ plan: option, label }) => (
            <label
              key={option}
              className={cn(
                'inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                range === option ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/60 bg-card hover:border-foreground',
              )}
            >
              <input type="radio" name={`${id}-range`} className="sr-only" checked={range === option} onChange={() => pickRange(option)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
