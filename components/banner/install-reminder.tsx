'use client'

import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Sits above the other builder steps until somebody copies the code of an account's first banner.
export function InstallReminder({ snippet, onCopy }: { snippet: string; onCopy: () => void }) {
  return (
    <section
      aria-labelledby="install-reminder-title"
      className="mb-6 space-y-3 rounded-lg border border-primary/40 bg-primary/[0.03] p-4 shadow-sm"
    >
      <div>
        <h2 id="install-reminder-title" className="text-base font-medium text-foreground">
          Next: install your banner
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Paste this code in your site&apos;s &lt;head&gt;. Until you do, visitors won&apos;t see the banner.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-background px-3 py-2.5 font-mono text-xs text-foreground">
          {snippet}
        </code>
        <Button type="button" onClick={onCopy}>
          <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
          Copy install snippet
        </Button>
      </div>
    </section>
  )
}
