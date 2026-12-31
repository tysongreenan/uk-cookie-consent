'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LOYALTY_YEARLY_USD, PLAN_SETTINGS, formatUsd, formatViews, isMeteredPlan, planLabelFor } from '@/lib/plan-settings'
import { dueLine, endLine, formatCount, paysWords, renewLine } from '@/lib/usage-copy'
import { useUsage } from './use-usage'

/**
 * The plan at the top of Settings, Billing. `ownTier` is the plan of the person signed in;
 * inside someone else's workspace the views belong to its owner, so they are left out.
 */
export function BillingPlan({ ownTier }: { ownTier: string }) {
  const state = useUsage()
  if (state.status === 'loading') return <Skeleton role="status" aria-label="Loading your plan" className="h-[5.75rem]" />
  const usage = state.status === 'ready' && state.answer.access === 'owner' ? state.answer.usage : undefined
  const tier = usage?.planTier ?? ownTier
  const plan = isMeteredPlan(tier) ? tier : null
  const lifetime = tier === 'pro_lifetime' || tier === 'pro'
  const ending = usage ? dueLine(usage, true) ?? endLine(usage) : null
  const elsewhere = state.status === 'ready' && state.answer.access !== 'owner'
  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-lg font-medium">{plan ? planLabelFor(plan) : lifetime ? 'Pro, bought once' : 'Custom plan'}</p>
        <p className="mt-1 max-w-[60ch] text-pretty text-sm text-muted-foreground">
          {elsewhere
            ? `This workspace runs on ${state.answer.ownerName || 'its owner'}'s plan.`
            : lifetime
              ? `You keep everything you bought, with no view limit. Features we add later are ${formatUsd(LOYALTY_YEARLY_USD)} a year for you.`
              : plan
                ? `${usage ? `${paysWords(usage)}.` : PLAN_SETTINGS[plan].yearlyUsd ? "We couldn't load the details of your plan." : 'Costs nothing.'}${usage && renewLine(usage) ? ` ${renewLine(usage)}` : ''}${usage?.limit ? ` ${usage.about ? 'About ' : ''}${formatCount(usage.used, usage.about)} of ${formatViews(usage.limit.included)} views used this ${usage.period.kind}.` : ''}`
                : 'Your plan was set up by hand. Email support@cookie-banner.ca to change it.'}
        </p>
        {ending ? <p className="mt-1 max-w-[60ch] text-pretty text-sm font-medium">{ending}</p> : null}
      </div>
      {elsewhere ? null : (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="outline" asChild><Link href="/dashboard/usage">See usage</Link></Button>
          {plan || lifetime ? <Button asChild><Link href="/upgrade">{plan === 'free' ? 'See plans' : lifetime ? 'See the offer' : 'Change plan'}</Link></Button> : null}
        </div>
      )}
    </div>
  )
}
