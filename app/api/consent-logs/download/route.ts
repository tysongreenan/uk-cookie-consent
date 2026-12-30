import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { AuditAction, logActivity } from '@/lib/audit-log'
import { authOptions } from '@/lib/auth'
import { consentCsv, exportAccess } from '@/lib/consent-export'
import { newPricingOn } from '@/lib/plan-settings'
import { RateLimit } from '@/lib/rate-limit'
import { isUuid } from '@/lib/visitor-endpoint'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const maxDuration = 300

const limiter = new RateLimit({ name: 'consent-download', windowMs: 60 * 60 * 1000, maxRequests: 20 })
const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/**
 * GET /api/consent-logs/download?from=YYYY-MM-DD&to=YYYY-MM-DD&bannerId=... Days are UTC, all three can be left out.
 * `start` is the moment at the end of a file that didn't hold everything, for the file after it.
 */
export async function GET(request: NextRequest) {
  if (!newPricingOn()) return refuse('Not found', 404)
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return refuse('Unauthorized', 401)
  const userId = session.user.id

  const query = new URL(request.url).searchParams
  const [from, to, bannerId, start] = ['from', 'to', 'bannerId', 'start'].map((name) => query.get(name) || null)
  if ((from && !isDay(from)) || (to && !isDay(to))) return refuse('Pick valid dates.', 400)
  if (from && to && from > to) return refuse('The first day is after the last one.', 400)
  if (start && !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(start)) return refuse('Start again with the first file.', 400)
  if (bannerId && !isUuid(bannerId)) return refuse('Pick a banner from the list.', 400)

  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    const allowed = await exportAccess(supabase, userId)
    if (!allowed.scope) {
      return refuse(allowed.access === 'plan' ? 'Downloading records comes with Business.' : 'Only the owner and admins of this workspace can download records.', 403)
    }
    const { scope } = allowed
    if (!(await limiter.check(request, userId)).allowed) return refuse('That is a lot of downloads. Try again in an hour.', 429)

    const now = new Date().toISOString()
    // The database keeps finer times than the file shows, so take the whole millisecond.
    const end = [now, to && `${to}T23:59:59.999999Z`, start && start.replace('Z', '999Z')].filter((time) => time !== null).sort()[0]
    const file = consentCsv(supabase, scope, { from: from && `${from}T00:00:00Z`, to: end, bannerId })
    // The first piece before the answer: if the database is down, this is an error and not half a file.
    let next: IteratorResult<string> | null = await file.next()
    logActivity(userId, AuditAction.CONSENT_RECORDS_DOWNLOAD, request, { from, to, start, bannerId, teamId: scope.teamId })

    const encoder = new TextEncoder()
    let left = false
    // A page is only read when the browser is ready for it, and none after it leaves.
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const piece = next ?? (await file.next())
          next = null
          if (piece.done) controller.close()
          else controller.enqueue(encoder.encode(piece.value))
        } catch (error) {
          if (left) return
          console.error('[CONSENT-DOWNLOAD] stopped halfway:', error instanceof Error ? error.message : error)
          controller.error(error)
        }
      },
      async cancel() {
        left = true
        await file.return(undefined)
      },
    })
    return new Response(body, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="consent-records-${from || 'start'}-to-${end.slice(0, 10)}${start ? '-continued' : ''}.csv"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('[CONSENT-DOWNLOAD] failed:', error instanceof Error ? error.message : error)
    return refuse("We couldn't make the file. Try again in a moment.", 500)
  }
}
