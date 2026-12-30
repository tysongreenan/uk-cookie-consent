// Every hour: is any banner getting a flood of views that looks like a bot? (See lib/traffic-spike.ts.)
// Emails ADMIN_EMAILS only, never customers. Reads the existing daily totals; the banner script and
// the tracking routes do nothing extra for this. Only paid accounts have daily totals, so free
// banners are not checked.
//
// One incident per banner, kept in audit_log: the first hit emails once ('health.traffic_alert');
// when it stops being far above normal (a day later at the soonest) an all-clear is sent ('health.traffic_recovered').
import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { notifyAdmins } from '@/lib/admin-email'
import { addDays, findSpike, HISTORY_DAYS, MIN_EXTRA_VIEWS, type Day, type Spike } from '@/lib/traffic-spike'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const ALERT = 'health.traffic_alert'
const RECOVERED = 'health.traffic_recovered'
const QUERY_TIMEOUT_MS = 8000
// An incident stays open at least this long, so a level hovering near the line can't email all day.
const MIN_OPEN_MS = 24 * 60 * 60 * 1000
// Past this, leave the remaining banners for next hour: being cut off mid-alert would lose it.
const STOP_STARTING_MS = 40_000
// How far back a flood's first day is looked for, on top of the history needed to know "normal".
const LOOKBACK_DAYS = HISTORY_DAYS * 2

const deadline = () => AbortSignal.timeout(QUERY_TIMEOUT_MS)
const count = (n: number) => Math.round(n).toLocaleString('en-US')

type Banner = { userId: string; bannerId: string; name: string; privacyUrl?: string }

async function loadDays(supabase: SupabaseClient, banner: Banner, today: string): Promise<Day[]> {
  const { data, error } = await supabase
    .from('banner_stats')
    .select('date, impressions, accepts, rejects')
    .eq('user_id', banner.userId)
    .eq('banner_id', banner.bannerId)
    .gte('date', addDays(today, -LOOKBACK_DAYS))
    .abortSignal(deadline())
  if (error) throw new Error(error.message)
  return (data || []).map((r) => ({ date: r.date, views: Number(r.impressions) || 0, choices: (Number(r.accepts) || 0) + (Number(r.rejects) || 0) }))
}

/** "US 60%, CA 30%" for the days in question, or null when there is nothing to show. */
async function topValues(supabase: SupabaseClient, banner: Banner, dimension: string, daysBack: number): Promise<string | null> {
  const { data, error } = await supabase
    .rpc('get_visitor_breakdown', { p_user_id: banner.userId, p_dimension: dimension, p_banner_id: banner.bannerId, p_days: daysBack })
    .abortSignal(deadline())
  const rows = (error ? [] : data || []) as { value: string; impressions: number }[]
  // The database returns the top 20, so shares are of those.
  const total = rows.reduce((sum, r) => sum + Number(r.impressions), 0)
  if (!total) return null
  return rows.slice(0, 3).map((r) => `${r.value} ${Math.round((Number(r.impressions) / total) * 100)}%`).join(', ')
}

async function describe(supabase: SupabaseClient, banner: Banner, spike: Spike, now: Date): Promise<{ subject: string; text: string }> {
  const { data: owner } = await supabase.from('User').select('email').eq('id', banner.userId).abortSignal(deadline()).maybeSingle()
  // Banners don't store their website; the privacy policy link usually points at it.
  let site = 'unknown'
  try {
    site = new URL(banner.privacyUrl || '').hostname || site
  } catch {}

  const daysBack = spike.isToday ? 0 : 1
  const breakdown = await Promise.all(
    ([['Countries', 'country'], ['Devices', 'device'], ['Came from', 'source']] as const).map(async ([label, dimension]) => {
      const top = await topValues(supabase, banner, dimension, daysBack)
      return top ? `${label}: ${top}` : null
    }),
  )

  // The breakdown can't be asked for one past day, so yesterday's includes today.
  const when = spike.isToday ? `so far today (${spike.date}, up to ${now.toISOString().slice(11, 16)} UTC)` : `yesterday (${spike.date} UTC)`
  return {
    subject: `cookie-banner.ca: "${banner.name}" views look like a bot`,
    text: [
      `A banner is getting far more views than usual, without more people accepting or rejecting. That looks like a bot, though it can't be certain.`,
      `Banner: ${banner.name} (${banner.bannerId})\nSite: ${site}\nAccount: ${owner?.email || 'unknown'}`,
      `Views ${when}: ${count(spike.views)}. Normal for that long: about ${count(spike.normalViews)} (${(spike.views / spike.normalViews).toFixed(1)}x).\nAccepts and rejects: ${count(spike.choices)}. Normal: about ${count(spike.normalChoices)}.`,
      breakdown.some(Boolean)
        ? [`Where the views came from, ${spike.isToday ? 'today' : 'yesterday and today together'}:`, ...breakdown.filter(Boolean)].join('\n')
        : 'No country or device details recorded.',
      `It began on ${spike.since} (UTC). You'll get one more email when the views come back down.`,
    ].join('\n\n'),
  }
}

/** Nobody got the email: take the incident row back so the next run tries again. */
async function unclaim(supabase: SupabaseClient, token: string): Promise<void> {
  const { error } = await supabase.from('audit_log').delete().eq('metadata->>token', token).abortSignal(deadline())
  if (error) console.error('[TRAFFIC] could not take back an unsent incident row:', token, error.message)
}

export async function GET(request: NextRequest) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
  const now = new Date()
  const started = performance.now()
  const today = now.toISOString().slice(0, 10)

  // A banner can't be MIN_EXTRA_VIEWS over normal with fewer views than that, so this skips everyone small.
  const { data: busy, error: busyError } = await supabase
    .from('banner_stats')
    .select('user_id, banner_id')
    .gte('date', addDays(today, -1))
    .gte('impressions', MIN_EXTRA_VIEWS)
    .abortSignal(deadline())
  // Without the incident log a flood would email every hour, so do nothing.
  const { data: log, error: logError } = await supabase
    .from('audit_log')
    .select('action, metadata, created_at')
    .in('action', [ALERT, RECOVERED])
    .order('created_at', { ascending: false })
    .limit(500)
    .abortSignal(deadline())
  if (busyError || logError) {
    console.error('[TRAFFIC] check could not run:', busyError?.message || logError?.message)
    return NextResponse.json({ ok: false }, { status: 500 })
  }

  // Newest row per banner wins: an alert means the incident is still open.
  const latest = new Map<string, { action: string; metadata: { name?: string }; created_at: string }>()
  for (const row of log || []) if (!latest.has(row.metadata.banner_id)) latest.set(row.metadata.banner_id, row)

  // Only the account that owns a banner counts for it, so look the owners up.
  const ids = Array.from(new Set((busy || []).map((r) => r.banner_id).filter(Boolean)))
  const { data: owned, error: ownedError } = ids.length
    ? await supabase.from('SimpleBanners').select('id, userId, name, config').in('id', ids).abortSignal(deadline())
    : { data: [], error: null }
  if (ownedError) {
    console.error('[TRAFFIC] check could not run:', ownedError.message)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
  const banners: Banner[] = (owned || []).map((b) => ({
    userId: b.userId,
    bannerId: b.id,
    name: String(b.name || 'Unnamed banner').replace(/\s+/g, ' ').slice(0, 80),
    privacyUrl: b.config?.branding?.privacyPolicy?.url,
  }))

  const flagged = new Set<string>()
  let alerted = 0
  let failed = 0

  for (const banner of banners) {
    if (performance.now() - started > STOP_STARTING_MS) {
      failed++
      flagged.add(banner.bannerId)
      continue
    }
    try {
      const spike = findSpike(await loadDays(supabase, banner, today), now)
      if (!spike) continue
      flagged.add(banner.bannerId)
      if (latest.get(banner.bannerId)?.action === ALERT) continue

      const { subject, text } = await describe(supabase, banner, spike, now)
      // Claim the incident before sending; if it can't be saved, try again next hour.
      const token = crypto.randomUUID()
      const { error } = await supabase
        .from('audit_log')
        .insert({ user_id: null, action: ALERT, metadata: { token, banner_id: banner.bannerId, name: banner.name, since: spike.since } })
        .abortSignal(deadline())
      if (error) throw new Error(error.message)
      if (await notifyAdmins(subject, text)) alerted++
      else {
        failed++
        await unclaim(supabase, token)
      }
    } catch (e) {
      failed++
      // Couldn't tell: leave any open incident open.
      flagged.add(banner.bannerId)
      console.error('[TRAFFIC] check failed for banner', banner.bannerId, e instanceof Error ? e.message : e)
    }
  }

  for (const [bannerId, row] of Array.from(latest)) {
    if (row.action !== ALERT || flagged.has(bannerId) || now.getTime() - Date.parse(row.created_at) < MIN_OPEN_MS) continue
    const token = crypto.randomUUID()
    const { error } = await supabase
      .from('audit_log')
      .insert({ user_id: null, action: RECOVERED, metadata: { token, banner_id: bannerId } })
      .abortSignal(deadline())
    if (error) failed++
    else if (!(await notifyAdmins('cookie-banner.ca: banner views are back to normal', `Banner "${row.metadata.name}" (${bannerId}) is no longer far above its normal number of views, as of ${now.toISOString()}.`))) {
      failed++
      await unclaim(supabase, token)
    }
  }

  return NextResponse.json({ ok: failed === 0, checked: banners.length, alerted }, { status: failed ? 500 : 200 })
}
