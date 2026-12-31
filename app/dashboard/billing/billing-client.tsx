'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { PageHeader } from '@/components/dashboard/page-header'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { BillingView } from '@/components/usage/billing-view'
import { useBilling } from '@/components/usage/use-billing'
import { useUsage } from '@/components/usage/use-usage'

export function BillingClient() {
  const { status } = useSession()
  const router = useRouter()
  const usage = useUsage()
  const answer = usage.status === 'ready' ? usage.answer : null
  const billing = useBilling(answer?.access === 'owner')
  useEffect(() => {
    if (status === 'unauthenticated') router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(`/dashboard/billing${window.location.search}`)}`)
  }, [status, router])

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Billing" />
        {usage.status === 'error' ? (
          <div role="alert" className="rounded-lg border border-border bg-card p-5">
            <p className="font-medium">We couldn&apos;t load your plan</p>
            <p className="mt-1 text-sm text-muted-foreground">Your banner isn&apos;t affected. Try again in a moment.</p>
            <Button variant="outline" className="mt-4" onClick={usage.retry}>Try again</Button>
          </div>
        ) : answer && (answer.access !== 'owner' || !answer.usage) ? (
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="font-medium">{answer.ownerName || 'The workspace owner'} pays for this workspace</p>
            <p className="mt-1 max-w-[60ch] text-pretty text-sm text-muted-foreground">Only they can see and change billing. To see your own, switch to your own workspace.</p>
          </div>
        ) : answer?.usage && billing.status !== 'loading' ? (
          <BillingView usage={answer.usage} billing={billing} refreshUsage={usage.refresh} />
        ) : (
          <div role="status" aria-label="Loading your billing" className="space-y-6">
            <Skeleton className="h-[26rem]" />
            <Skeleton className="h-56" />
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
