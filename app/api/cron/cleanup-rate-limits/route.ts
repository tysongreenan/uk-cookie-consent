/**
 * Daily cron: clears the counters behind the rate limits (table rate_limit_buckets).
 *
 * They hold IP addresses. The longest limit in the app looks back 24 hours, so an older counter is never read
 * again. A counter can be almost a day old when this runs, so it can stay for up to two days. These are people
 * signing in and the like: visitors of customer sites are only counted in memory (lib/memory-rate-limit.ts).
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'
// A saved database answer would skip the job. Keep this, whatever Next's default is.
export const fetchCache = 'force-no-store'

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    return NextResponse.json({ error: 'Supabase config missing' }, { status: 500 })
  }

  const { data, error } = await createClient(url, key).rpc('cleanup_rate_limit_buckets')
  if (error) {
    console.error('[CRON] Rate limit cleanup failed:', error.message)
    return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 })
  }

  console.log(`[CRON] Rate limit cleanup: ${data} old counters deleted`)
  return NextResponse.json({ success: true, deleted: data })
}
