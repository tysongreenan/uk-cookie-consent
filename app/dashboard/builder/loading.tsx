import { Skeleton } from '@/components/ui/skeleton'

// Mirrors the builder layout: header, section rail, editor column and preview window.
export default function BuilderLoading() {
  return (
    <div className="min-h-screen bg-background" role="status" aria-label="Loading builder">
      <div className="border-b border-border">
        <div className="container mx-auto flex items-center gap-3 px-4 py-3">
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-6 w-40" />
          <div className="ml-auto flex gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-28 rounded-full" />
          </div>
        </div>
      </div>

      <div className="container mx-auto grid grid-cols-1 gap-6 px-4 py-8 lg:grid-cols-12">
        {/* Section rail */}
        <div className="lg:col-span-2">
          <Skeleton className="mb-4 h-2 w-full rounded-full" />
          <div className="flex gap-1 overflow-hidden lg:flex-col">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-32 flex-none rounded-lg lg:w-full" />
            ))}
          </div>
        </div>

        {/* Editor */}
        <div className="space-y-4 lg:col-span-6">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-lg" />
            ))}
          </div>
        </div>

        {/* Preview window */}
        <div className="lg:col-span-4">
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
            <Skeleton className="mb-4 h-6 w-32" />
            <Skeleton className="h-[420px] w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  )
}
