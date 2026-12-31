'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { AlertCircle, AlertTriangle } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { noticeFor, stepCopy, stepFor } from '@/lib/usage-copy'
import type { Notice } from '@/lib/usage-copy'
import type { UsageSummary } from '@/lib/plan-usage'
import { newPricingOn, type BillingPeriod } from '@/lib/plan-settings'
import { cn } from '@/lib/utils'
import { useCheckout, type Purchase } from './use-checkout'
import { useUsage } from './use-usage'

export function NoticeBox({ notice, children }: { notice: Notice; children?: ReactNode }) {
  const Icon = notice.tone === 'urgent' ? AlertCircle : AlertTriangle
  return (
    <section
      aria-label={notice.title}
      className={cn('flex flex-col gap-4 rounded-lg border bg-card p-5 sm:flex-row sm:items-center sm:justify-between', notice.tone === 'urgent' ? 'border-destructive' : 'border-foreground/40')}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', notice.tone === 'urgent' ? 'text-destructive' : 'text-foreground')} aria-hidden="true" />
        <div>
          <h2 className="font-medium">{notice.title}</h2>
          <p className="mt-1 max-w-[65ch] text-pretty text-sm text-muted-foreground">{notice.body}</p>
        </div>
      </div>
      {children ? <div className="shrink-0 empty:hidden">{children}</div> : null}
    </section>
  )
}

/** The suggested next step as a button, with the reason under it. Only for the person who holds the plan. `period`: what someone who doesn't pay yet picked. */
export function StepButton({ usage, showWhy = false, period = 'year' }: { usage: UsageSummary; showWhy?: boolean; period?: BillingPeriod }) {
  const { buy, busy, error } = useCheckout()
  const step = stepFor(usage)
  const copy = step ? stepCopy(step, usage, undefined, usage.billing ?? period) : null
  if (!step || !copy || step.kind === 'none') return null
  const purchase: Purchase = step.kind === 'plan' ? { plan: step.plan, period: usage.billing ?? period } : { topups: step.count }
  return (
    <div>
      <Button onClick={() => buy(purchase)} aria-disabled={busy(purchase)} className="h-auto min-h-10 whitespace-normal">
        {busy(purchase) ? 'Opening payment page' : copy.label}
      </Button>
      {showWhy ? <p className="mt-2 text-pretty text-sm text-muted-foreground">{copy.why}</p> : null}
      <p role="alert" className="text-sm font-medium text-destructive empty:hidden mt-2">{error}</p>
    </div>
  )
}

/** On every dashboard page while views are nearly or fully used. The usage page has its own. */
export function DashboardUsageNotice() {
  return newPricingOn() ? <LoadedNotice /> : null
}

function LoadedNotice() {
  const pathname = usePathname()
  const state = useUsage()
  if (pathname === '/dashboard/usage' || state.status !== 'ready' || !state.answer.usage) return null
  const notice = noticeFor(state.answer.usage)
  // Billing shows the views itself. Only a banner that is off, or about to be, is worth a second word there.
  if (!notice || (pathname === '/dashboard/billing' && notice.tone !== 'urgent')) return null
  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      <NoticeBox notice={notice}>
        <Button asChild variant={notice.tone === 'urgent' ? 'default' : 'outline'}>
          <Link href="/dashboard/usage">{state.answer.access === 'owner' ? 'See your options' : 'See usage'}</Link>
        </Button>
      </NoticeBox>
    </div>
  )
}
