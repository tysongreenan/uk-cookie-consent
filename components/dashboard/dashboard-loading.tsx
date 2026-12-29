import { Skeleton } from '@/components/ui/skeleton'

/** Matches the dashboard shell (sidebar, top bar) and the shared page layout, so nothing jumps when the page loads. */
export default function DashboardLoading() {
  return (
    <div className="flex min-h-screen bg-background" role="status" aria-label="Loading">
      <div className="hidden w-64 shrink-0 bg-muted/60 p-4 lg:block">
        <Skeleton className="h-8 w-32" />
        <div className="mt-8 space-y-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-end border-b border-border px-4 sm:px-6">
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>

        <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <Skeleton className="h-10 w-36 rounded-full" />
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-5 shadow-sm">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-3 h-7 w-16" />
              </div>
            ))}
          </div>

          <div className="divide-y divide-border rounded-lg border border-border bg-card shadow-sm">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between px-5 py-4">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-8 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
