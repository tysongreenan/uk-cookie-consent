'use client'

import { useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { PageHeader } from '@/components/dashboard/page-header'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { UsageView } from '@/components/usage/usage-view'
import { useUsage } from '@/components/usage/use-usage'

export function UsageClient() {
  const { status } = useSession()
  const router = useRouter()
  const state = useUsage()
  useEffect(() => {
    if (status === 'unauthenticated') router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(`/dashboard/usage${window.location.search}`)}`)
  }, [status, router])

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Usage" description="How many views your banners used, and your plan." />
        {state.status === 'ready' ? <UsageView answer={state.answer} /> : null}
        {state.status === 'error' ? (
          <div role="alert" className="rounded-lg border border-border bg-card p-5">
            <p className="font-medium">We couldn&apos;t load your views</p>
            <p className="mt-1 text-sm text-muted-foreground">Your banner isn&apos;t affected. Try again in a moment.</p>
            <Button variant="outline" className="mt-4" onClick={state.retry}>Try again</Button>
          </div>
        ) : null}
        {state.status === 'loading' ? (
          <div role="status" aria-label="Loading your views" className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]"><Skeleton className="h-80" /><Skeleton className="h-64" /></div>
            <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-60" /><Skeleton className="h-60" /></div>
          </div>
        ) : null}
      </div>
    </DashboardLayout>
  )
}
