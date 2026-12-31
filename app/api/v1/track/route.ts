import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { MemoryRateLimit } from '@/lib/memory-rate-limit'
import { isA11yTrackEvent } from '@/lib/accessibility'
import { hasProFeatures } from '@/lib/plan-restrictions'
import { newPricingOn } from '@/lib/plan-settings'
import {
  FREE_VIEW_EVENT,
  FREE_WEIGHT_ACCEPT_FROM_VIEWS,
  bannerViewsThisMonth,
  countableEvents,
  looksAutomated,
  safeViewWeight,
  sectionPath,
  viewMonth,
} from '@/lib/free-views'
import { cleanPagePath, isUuid, readJsonObject } from '@/lib/visitor-endpoint'
import { getBannerAccess, isBusyBanner } from '@/lib/visitor-lookups'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

const VALID_EVENT_TYPES = ['impression', 'accept', 'reject', 'dismiss', 'custom']
const VALID_DEVICES = new Set(['mobile', 'tablet', 'desktop'])
const MAX_WEIGHTED_EVENTS_PER_REQUEST = 3
// The script never queues more than 5 banner events (2 rows each) or 10 menu events (1 row each).
const MAX_DATABASE_WRITES_PER_REQUEST = 10
// Ten real events are about 4 KB.
const MAX_BODY_BYTES = 16 * 1024

// Database errors after which nothing was saved and one more try makes sense: the function is missing, or it
// stopped on an error and was rolled back. Not in here: a lost connection or no answer (it may have been saved, and
// a statistic must never count twice), and a database that is full, busy or shutting down (codes 08 and 5x).
const NOTHING_SAVED = /^(PGRST202|(?!08|40003)[0-4][0-9A-Z]{4}|(P0|XX)[0-9A-Z]{3})$/

// 30 requests per minute per IP (one page load = ~2 requests max)
const trackRateLimit = new MemoryRateLimit({
  windowMs: 60 * 1000,
  maxRequests: 30,
})

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  )
}

type BannerEvent = {
  type: string
  source: string
  device: string
  country: string
  page_path: string
  decision_time_ms: number | null
  is_returning: boolean
  gpc: boolean
  weight: number
}

/** Saves the daily totals and the visitor rows in one call, or in two calls per event if that one can't run. */
async function saveBannerEvents(
  supabase: ReturnType<typeof getSupabase>,
  userId: string,
  bannerId: string,
  date: string,
  events: BannerEvent[]
) {
  if (events.length === 0) return

  const { error } = await supabase.rpc('record_banner_events', {
    p_user_id: userId,
    p_banner_id: bannerId,
    p_date: date,
    p_events: events,
  })
  if (!error) return

  const tryAgain = NOTHING_SAVED.test(error.code ?? '')
  console.error('[TRACK] events RPC failed:', { userId, bannerId, tryAgain, code: error.code, error: error.message })
  if (!tryAgain) return

  await Promise.all(events.flatMap((event) => {
    const shared = {
      p_user_id: userId,
      p_banner_id: bannerId,
      p_date: date,
      p_event_type: event.type,
      p_decision_time_ms: event.decision_time_ms,
      p_gpc: event.gpc,
      p_weight: event.weight,
    }
    const calls = {
      stat: supabase.rpc('record_banner_stat', { ...shared, p_is_returning: event.is_returning }),
      visitor: supabase.rpc('record_banner_visitor', {
        ...shared,
        p_source: event.source,
        p_device: event.device,
        p_country: event.country,
        p_page_path: event.page_path,
      }),
    }
    return Object.entries(calls).map(async ([type, call]) => {
      const { error } = await call
      if (error) console.error(`[TRACK] ${type} RPC failed:`, { userId, bannerId, event: event.type, error: error.message })
    })
  }))
}

export async function POST(request: NextRequest) {
  try {
    // Rate limit
    const rateLimitResult = await trackRateLimit.check(request)
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers: CORS_HEADERS }
      )
    }

    const body = await readJsonObject(request, MAX_BODY_BYTES)
    const userId = body?.userId
    const bannerId = body?.bannerId
    if (!body || !isUuid(userId) || !isUuid(bannerId)) {
      console.warn('[TRACK] Refused: invalid body, user ID or banner ID')
      return NextResponse.json(
        { error: 'Invalid body, user ID or banner ID' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    if (!Array.isArray(body.events) || body.events.length === 0 || body.events.length > 10) {
      console.warn('[TRACK] Refused: invalid events')
      return NextResponse.json(
        { error: 'Invalid events (1-10 required)' },
        { status: 400, headers: CORS_HEADERS }
      )
    }
    const events = body.events.filter((e) => e && typeof e === 'object' && typeof e.type === 'string')

    const supabase = getSupabase()

    // Both ids are public in banner.js. Without this check a made-up request could
    // file numbers under banners that don't exist or belong to someone else.
    const access = await getBannerAccess(supabase, userId, bannerId)
    if (access.status === 'lookup_failed') {
      console.error('[TRACK] Lookup failed:', { userId, bannerId, error: access.error })
      return NextResponse.json({ success: false }, { status: 503, headers: CORS_HEADERS })
    }
    if (access.status !== 'ok') {
      console.warn('[TRACK] Refused:', access.status)
      return NextResponse.json({ success: false, reason: access.status }, { status: 200, headers: CORS_HEADERS })
    }

    // Statistics need Pro: the account's own or its workspace owner's.
    if (!access.plans.some((plan) => hasProFeatures(plan.tier))) {
      // Free accounts get no analytics, but their banner views are counted
      // against the monthly free allowance (one row per banner per month).
      const byDay = newPricingOn()
      if (byDay && looksAutomated(request.headers.get('user-agent'))) {
        return NextResponse.json({ success: false, reason: 'automated' }, { headers: CORS_HEADERS })
      }
      const counts = byDay ? countableEvents(events) : []
      const view = byDay ? counts[0] : events.find((e) => e.type === FREE_VIEW_EVENT)
      if (view) {
        // Weight 20 is only honoured once this banner is half-way to sampling.
        let freeWeight = 1
        if (safeViewWeight(view.weight) > 1) {
          const views = await bannerViewsThisMonth(supabase, userId, bannerId)
          if (views >= FREE_WEIGHT_ACCEPT_FROM_VIEWS) freeWeight = safeViewWeight(view.weight)
        }
        if (byDay) {
          // New pricing: the same daily totals Pro banners use, choices included.
          const results = await Promise.all(counts.map(({ type }) => supabase.rpc('record_banner_stat', {
            p_user_id: userId,
            p_date: new Date().toISOString().slice(0, 10),
            p_event_type: type,
            p_banner_id: bannerId,
            p_weight: freeWeight,
          })))
          const failed = results.find((r) => r.error)?.error
          if (failed) console.error('[TRACK] view count failed:', { userId, bannerId, error: failed.message })
          return NextResponse.json({ success: !failed }, { headers: CORS_HEADERS })
        }
        const { error } = await supabase.rpc('increment_free_view', {
          p_user_id: userId,
          p_banner_id: bannerId,
          p_month: viewMonth(),
          p_weight: freeWeight,
        })
        if (error) {
          console.error('[TRACK] free view RPC failed:', { userId, bannerId, error: error.message })
        }
        return NextResponse.json({ success: !error }, { headers: CORS_HEADERS })
      }
      return NextResponse.json(
        { success: false, reason: 'plan_required' },
        { status: 200, headers: CORS_HEADERS }
      )
    }

    const today = new Date().toISOString().split('T')[0]

    // Country comes from this request's own IP header; the client value is baked
    // into a cached script, so it is only a fallback.
    const headerCountry = request.headers.get('x-vercel-ip-country')

    const a11yEvents: string[] = []
    const bannerEvents: BannerEvent[] = []
    let writes = 0

    // A sampled page view sends at most an impression and a decision. Capping
    // weighted events per request limits how far a forged request can inflate
    // an account's numbers.
    let weightedEvents = 0

    // Weight 20 is only honoured for a banner that is really busy. One lookup,
    // and only when some event claims it, so ordinary banners cost nothing extra.
    const claimsWeight = events.some((e) => !isA11yTrackEvent(e.type) && safeViewWeight(e.weight) > 1)
    const honourWeight = claimsWeight && await isBusyBanner(supabase, userId, bannerId)

    for (const event of events) {
      if (!VALID_EVENT_TYPES.includes(event.type) && !isA11yTrackEvent(event.type)) continue
      writes += isA11yTrackEvent(event.type) ? 1 : 2
      if (writes > MAX_DATABASE_WRITES_PER_REQUEST) break

      if (isA11yTrackEvent(event.type)) {
        a11yEvents.push(event.type)
        continue
      }

      // Normalize 'custom' (preferences modal) to 'accept' for stats —
      // custom preferences are a form of consent acceptance
      const eventType = event.type === 'custom' ? 'accept' : event.type

      const decisionTime = typeof event.decisionTime === 'number' && event.decisionTime > 0 && event.decisionTime < 300000
        ? Math.round(event.decisionTime)
        : null

      const safeGpc = Boolean(event.gpc)

      // Validate and sanitize dimension fields (backward compatible — defaults if missing)
      const safeSource = (typeof event.source === 'string' && /^[a-zA-Z0-9._+\-]{1,50}$/.test(event.source))
        ? event.source.toLowerCase() : 'direct'
      const safeDevice = (typeof event.device === 'string' && VALID_DEVICES.has(event.device))
        ? event.device : 'desktop'
      const safeCountry = (headerCountry && /^[A-Z]{2}$/.test(headerCountry))
        ? headerCountry
        : (typeof event.country === 'string' && /^[A-Z]{2}$/.test(event.country))
          ? event.country : 'unknown'
      const pagePath = cleanPagePath(event.pagePath)
      // High-traffic banners report 1 page view in N; each event counts for N
      // and pages are stored by section so the table stays small.
      let weight = honourWeight ? safeViewWeight(event.weight) : 1
      if (weight > 1 && ++weightedEvents > MAX_WEIGHTED_EVENTS_PER_REQUEST) weight = 1
      const safePagePath = weight > 1 ? sectionPath(pagePath) : pagePath

      bannerEvents.push({
        type: eventType,
        source: safeSource,
        device: safeDevice,
        country: safeCountry,
        page_path: safePagePath,
        decision_time_ms: decisionTime,
        is_returning: Boolean(event.isReturning),
        gpc: safeGpc,
        weight,
      })
    }

    await Promise.all([
      saveBannerEvents(supabase, userId, bannerId, today, bannerEvents),
      ...a11yEvents.map(async (type) => {
        const { error } = await supabase.rpc('increment_a11y_stat', {
          p_user_id: userId,
          p_date: today,
          p_event_type: type,
          p_banner_id: bannerId,
        })
        if (error) console.error('[TRACK] a11y RPC failed:', { userId, bannerId, event: type, error: error.message })
      }),
    ])

    return NextResponse.json(
      { success: true },
      { headers: CORS_HEADERS }
    )
  } catch (error) {
    console.error('[TRACK] Unexpected error:', error)
    return NextResponse.json(
      { success: false },
      { status: 500, headers: CORS_HEADERS }
    )
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  })
}
