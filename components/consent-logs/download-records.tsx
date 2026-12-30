'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatViews } from '@/lib/plan-settings'
import { dayAndYear } from '@/lib/usage-copy'

/** 'plan': it comes with Business. 'role': only the workspace's owner and admins may. */
export type DownloadAccess = 'yes' | 'plan' | 'role'
/** Same as in lib/consent-export.ts, which runs on the server only. */
const MAX_RECORDS = 250_000
const CUT_MARK = 'NOT ALL RECORDS'

/** The records as a CSV file, for the banner and the days picked in the filters above it. */
export function DownloadRecords({ access, from, to, banner }: { access: DownloadAccess; from: string; to: string; banner?: { id: string; name: string } }) {
  const [soFar, setSoFar] = useState<number | null>(null)
  const [result, setResult] = useState<{ failed: boolean; text: string; /** Where the next file starts, when this one didn't hold everything. */ next?: string; /** The filters it was made with. */ of?: string } | null>(null)
  if (access === 'role') return null
  if (access === 'plan') {
    return (
      <p className="text-sm text-muted-foreground">
        Need these as a file? <Link href="/upgrade?plan=business" className="text-primary underline underline-offset-4">Downloads come with Business</Link>.
      </p>
    )
  }

  const backwards = Boolean(from && to && from > to)
  const days = from && to ? (from === to ? `on ${dayAndYear(from)}` : `from ${dayAndYear(from)} to ${dayAndYear(to)}`)
    : from ? `since ${dayAndYear(from)}` : to ? `up to ${dayAndYear(to)}` : 'since the start'

  const filters = new URLSearchParams({ ...(from && { from }), ...(to && { to }), ...(banner && { bannerId: banner.id }) }).toString()
  const next = result?.of === filters ? result.next : undefined

  async function download() {
    if (soFar !== null || backwards) return
    setSoFar(0)
    setResult(null)
    try {
      const response = await fetch(`/api/consent-logs/download?${filters}${next ? `&start=${next}` : ''}`)
      if (!response.ok || !response.body) {
        const { error } = await response.json().catch(() => ({ error: '' }))
        throw new Error(error)
      }
      const parts: Uint8Array<ArrayBuffer>[] = []
      let lines = 0
      const reader = response.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        parts.push(value)
        value.forEach((byte) => { if (byte === 10) lines++ })
        setSoFar(Math.max(0, lines - 1))
      }
      const file = new Blob(parts, { type: 'text/csv' })
      const end = await file.slice(-300).text()
      const cut = end.match(new RegExp(`${CUT_MARK}: the next file starts at ([\\dT:.-]+Z)`))?.[1]
      const count = Math.max(0, lines - (cut ? 2 : 1))
      if (!count) return setResult({ failed: false, text: 'There are no records in these days, so there is no file.' })

      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'consent-records.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
      const records = `${formatViews(count)} ${count === 1 ? 'record' : 'records'}`
      setResult({
        failed: false,
        next: cut,
        of: filters,
        text: cut ? `This file has ${records} and goes back to ${dayAndYear(cut.slice(0, 10))}. The older ones are in the next file.` : next ? `Done. This last file has ${records}.` : `Done. The file has all ${records}.`.replace('all 1 record', '1 record'),
      })
    } catch (error) {
      // A message of ours, or a connection that broke halfway: then nothing is saved.
      const ours = error instanceof Error && !(error instanceof TypeError) ? error.message : ''
      setResult({ failed: true, next, of: filters, text: ours || "The download didn't finish, so no file was saved. Try again, or pick fewer days." })
    } finally {
      setSoFar(null)
    }
  }

  return (
    <section aria-label="Download records" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0 text-pretty text-sm text-muted-foreground">
        <p className="[overflow-wrap:anywhere]">
          {backwards ? 'The first day is after the last one, so there is nothing to download.' : `The file has every choice ${days}${from || to ? ', in UTC days' : ''}${banner ? `, for ${banner.name}` : ''}. Up to ${formatViews(MAX_RECORDS)} records at a time.`}
        </p>
        <p role="status" className="mt-1 font-medium text-foreground empty:sr-only">{result && !result.failed ? result.text : ''}</p>
        <p role="alert" className="mt-1 font-medium text-destructive empty:sr-only">{result?.failed ? result.text : ''}</p>
      </div>
      <Button variant="outline" onClick={download} aria-disabled={soFar !== null || backwards} className="shrink-0 tabular-nums aria-disabled:opacity-60">
        <Download className="mr-2 h-4 w-4" aria-hidden="true" />
        {soFar === null ? (next ? 'Download the next file' : 'Download CSV') : soFar ? `${formatViews(soFar)} records so far` : 'Making the file'}
      </Button>
    </section>
  )
}
