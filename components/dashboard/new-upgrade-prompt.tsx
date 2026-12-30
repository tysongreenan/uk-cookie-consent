import Link from 'next/link'
import { Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { pointsFor } from '@/lib/plan-copy'
import { PLAN_SETTINGS, formatUsd, type MeteredPlan } from '@/lib/plan-settings'
import { cn } from '@/lib/utils'

/** Shown where a feature needs a bigger plan. Names the cheapest plan that has it. */
export function NewUpgradePrompt({ feature, description, variant, plan, className }: {
  feature: string; description?: string; variant: 'banner' | 'card' | 'inline'; plan: MeteredPlan; className?: string
}) {
  const { name, yearlyUsd } = PLAN_SETTINGS[plan]
  const price = `${formatUsd(yearlyUsd)} a year`
  const { heading, points } = pointsFor(plan)
  const href = `/upgrade?plan=${plan}`

  if (variant === 'inline') {
    return (
      <div className={cn('inline-flex flex-wrap items-center gap-2', className)}>
        <Badge variant="secondary" className="font-sans normal-case tracking-normal">{name}</Badge>
        <span className="text-sm text-muted-foreground">{feature} comes with {name}, {price}</span>
        <Button asChild size="sm" variant="outline"><Link href={href}>See {name}</Link></Button>
      </div>
    )
  }
  if (variant === 'card') {
    return (
      <div className={cn('rounded-lg border border-border bg-card p-6 shadow-sm', className)}>
        <h3 className="text-lg font-medium">{feature} comes with {name}</h3>
        {description ? <p className="mt-1 text-pretty text-sm text-muted-foreground">{description}</p> : null}
        <p className="mt-4 text-sm text-muted-foreground">{heading}</p>
        <ul className="mt-2 space-y-2 text-sm">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{point}</li>
          ))}
        </ul>
        <Button asChild className="mt-5 w-full"><Link href={href}>See {name}, {price}</Link></Button>
      </div>
    )
  }
  return (
    <div className={cn('flex flex-col gap-4 rounded-lg border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5', className)}>
      <div>
        <h3 className="font-medium">{feature} comes with {name}</h3>
        {description ? <p className="mt-0.5 max-w-[65ch] text-pretty text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <Button asChild className="shrink-0"><Link href={href}>See {name}, {price}</Link></Button>
    </div>
  )
}
