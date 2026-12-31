'use client'

import { useId, useState } from 'react'
import type { MeteredPlan } from '@/lib/plan-settings'
import { cardFor } from '@/lib/plan-copy'
import { VISITOR_CHOICES, type VisitorChoice } from '@/lib/traffic-estimate'
import { cn } from '@/lib/utils'
import { InfoTip } from './info-tip'

/** "Find your plan": one question, one tap, and the plan that fits is named and marked below. */
export function TrafficBox({ onPlan }: { onPlan: (plan: MeteredPlan, why: string) => void }) {
  const id = useId()
  const [picked, setPicked] = useState<VisitorChoice | null>(null)

  function pick(choice: VisitorChoice) {
    setPicked(choice)
    onPlan(choice.answer.plan, choice.value === 'unsure' ? 'Start here' : 'Fits your visitors')
  }

  return (
    <fieldset aria-labelledby={`${id}-title`} className="min-w-0 rounded-lg border border-border bg-card px-4 py-3 text-left shadow-sm md:px-6">
      {/* The line under or beside the question is as tall as the longest answer, so nothing moves when one appears. */}
      <div className="flex flex-col gap-y-1 md:flex-row md:items-center md:justify-between md:gap-x-6">
        <h2 id={`${id}-title`} className="shrink-0 text-base font-medium">How many visitors a month?</h2>
        <div className="flex min-h-[3.75rem] min-w-0 items-center text-sm text-muted-foreground min-[360px]:min-h-10 lg:min-h-6">
          <p role="status" className="text-pretty">
            {picked ? (
              <>
                <a href={`#plan-${cardFor(picked.answer.plan)}`} className="relative font-medium text-foreground underline decoration-primary decoration-2 underline-offset-4 after:absolute after:-inset-2.5">{picked.answer.title}</a>{' '}
                {picked.answer.basis}
              </>
            ) : null}
          </p>
          {picked ? null : (
            <InfoTip asText label="Where do I find this?">
              {/* Names checked in Google's own help, December 2026: support.google.com/analytics/answer/10668965, 13412290 and 12253918. */}
              <span className="block">In Google Analytics, open Reports, then Reports snapshot.</span>
              <span className="mt-1.5 block">Set the dates at the top right to the last 30 days and look for Active users.</span>
            </InfoTip>
          )}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-[1fr_1fr_1.2fr] gap-x-1.5 gap-y-2 min-[360px]:grid-cols-3 sm:gap-x-2 lg:grid-cols-6">
        {VISITOR_CHOICES.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              'flex min-h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border text-center text-xs font-medium transition-colors sm:text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              choice === picked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/60 bg-card hover:bg-muted',
            )}
          >
            <input type="radio" name={`${id}-visitors`} value={choice.value} checked={choice === picked} onChange={() => pick(choice)} className="sr-only" />
            {choice.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
