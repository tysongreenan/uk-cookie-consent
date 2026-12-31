'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { MeteredPlan } from '@/lib/plan-settings'
import { cardFor } from '@/lib/plan-copy'
import { VISITOR_CHOICES, type TrafficAnswer, type VisitorChoice } from '@/lib/traffic-estimate'
import { cn } from '@/lib/utils'
import { InfoTip } from './info-tip'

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

type Mode = 'domain' | 'visitors'
const QUESTION = 'How many visitors a month?'

/**
 * "Find your plan": one question at a time, one answer. It asks for a domain. When we have no
 * numbers for that site, or the check fails, it asks for the visitors a month in the same place.
 * People who know their visitors can go there straight away.
 */
export function TrafficBox({ onPlan }: { onPlan: (plan: MeteredPlan | null, why?: string) => void }) {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLElement>(null)
  const choices = useRef<HTMLFieldSetElement>(null)
  const latest = useRef(0)
  const [mode, setMode] = useState<Mode>('domain')
  const [domain, setDomain] = useState('')
  const [focused, setFocused] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const [picked, setPicked] = useState<VisitorChoice['value'] | null>(null)
  const [result, setResult] = useState<TrafficAnswer | null>(null)
  const typed = useTyping(focused || domain !== '' || mode !== 'domain')

  function clear() {
    // An answer still on its way belongs to the old question.
    latest.current += 1
    setLoading(false)
    setError('')
    if (result) onPlan(null)
    setResult(null)
    setPicked(null)
  }

  function show(next: TrafficAnswer, label: string) {
    setResult(next)
    onPlan(next.plan, label)
  }

  function askVisitors(why = '') {
    clear()
    setReason(why)
    setMode('visitors')
    // What had focus here is gone, so the keyboard moves on to the question. Someone who already went elsewhere stays there.
    const here = document.activeElement
    if (here === document.body || box.current?.contains(here)) requestAnimationFrame(() => choices.current?.focus({ preventScroll: true }))
  }

  function askDomain() {
    clear()
    setMode('domain')
    requestAnimationFrame(() => field.current?.select())
  }

  async function analyze(event: React.FormEvent) {
    event.preventDefault()
    if (loading || mode !== 'domain') return
    clear()
    const mine = latest.current
    setLoading(true)
    try {
      const response = await fetch('/api/traffic-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain }),
        signal: AbortSignal.timeout(GIVE_UP_MS),
      })
      const body = (await response.json()) as (TrafficAnswer | { plan: null }) & { error?: string }
      if (mine !== latest.current) return
      if (response.status === 400 && body.error) {
        setError(body.error)
        field.current?.focus()
      } else if (!response.ok) {
        askVisitors("We couldn't check that just now.")
      } else if (body.plan === null) {
        askVisitors('We have no numbers for that site.')
      } else {
        show(body, 'Fits your site')
      }
    } catch {
      if (mine === latest.current) askVisitors("We couldn't check that just now.")
    } finally {
      if (mine === latest.current) setLoading(false)
    }
  }

  function pick({ value, answer }: VisitorChoice) {
    setPicked(value)
    show(answer, value === 'unsure' ? 'Start here' : 'Fits your visitors')
  }

  const answer = result ? (
    <>
      <a href={`#plan-${cardFor(result.plan)}`} className="relative font-medium text-foreground underline decoration-primary decoration-2 underline-offset-4 after:absolute after:-inset-2.5">{result.title}</a>{' '}
      {result.basis}
    </>
  ) : null
  return (
    // Always as tall as its tallest state, so nothing below moves when an answer or the question appears.
    <section ref={box} aria-labelledby={`${id}-title`} className="min-h-[15.75rem] text-left min-[375px]:min-h-[13rem] md:min-h-44 lg:min-h-32">
      <form
        onSubmit={analyze}
        noValidate
        className="grid gap-x-8 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 shadow-sm md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:px-6"
      >
        <div className="flex items-baseline justify-between gap-x-4 md:flex-col md:justify-start">
          <h2 id={`${id}-title`} className="text-base font-medium">Analyze your web traffic</h2>
          <button type="button" onClick={() => (mode === 'domain' ? askVisitors() : askDomain())} className="relative min-h-6 shrink-0 text-sm text-primary underline underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-1">
            {mode === 'domain' ? 'Pick visitors' : 'Use a domain'}
          </button>
        </div>
        {mode === 'domain' ? (
          <div className="flex gap-2">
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
                className="h-11 w-full rounded-full border border-muted-foreground/60 bg-card pl-10 pr-2 text-base shadow-sm sm:pr-4"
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
          </div>
        ) : (
          <fieldset ref={choices} tabIndex={-1} aria-describedby={`${id}-line`} className="min-w-0 outline-none">
            <legend className="sr-only">Visitors a month</legend>
            {/* The answer takes the question's place, so the choices stay where they are. */}
            <div className="flex min-h-10 items-center text-sm text-muted-foreground md:min-h-6">
              <p className="text-pretty">
                <span id={`${id}-line`} role="status">{answer ?? <>{reason} <span className="font-medium text-foreground">{QUESTION}</span></>}</span>{' '}
                {result ? null : (
                  <InfoTip asText label="Where do I find this?">
                    {/* Names checked in Google's own help, December 2026: support.google.com/analytics/answer/10668965, 13412290 and 12253918. */}
                    <span className="block">In Google Analytics, open Reports, then Reports snapshot.</span>
                    <span className="mt-1.5 block">Set the dates at the top right to the last 30 days and look for Active users.</span>
                  </InfoTip>
                )}
              </p>
            </div>
            <div className="mt-2 grid grid-cols-[1fr_1fr_1.2fr] gap-x-1.5 gap-y-2 min-[360px]:grid-cols-3 sm:gap-x-2 lg:grid-cols-6">
              {VISITOR_CHOICES.map((choice) => (
                <label
                  key={choice.value}
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border text-center text-xs font-medium transition-colors sm:text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                    choice.value === picked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/60 bg-card hover:bg-muted',
                  )}
                >
                  <input type="radio" name={`${id}-visitors`} value={choice.value} checked={choice.value === picked} onChange={() => pick(choice)} className="sr-only" />
                  {choice.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </form>

      {mode === 'domain' ? (
        <div id={`${id}-answer`} role="status" className="flex min-h-20 min-[360px]:min-h-16 items-center justify-center py-1 text-center text-sm md:min-h-12 md:text-base">
          {loading ? <p className="sr-only">Checking</p> : null}
          {error ? <p className="text-pretty font-medium text-destructive">{error}</p> : null}
          {!error && answer ? <p className="text-pretty text-muted-foreground">{answer}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
