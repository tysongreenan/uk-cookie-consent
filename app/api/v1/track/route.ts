import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { RateLimit } from '@/lib/rate-limit'
import { isA11yTrackEvent } from '@/lib/accessibility'
import { getEffectivePlanTier } from '@/lib/effective-plan'
import {
  FREE_VIEW_EVENT,
  FREE_WEIGHT_ACCEPT_FROM_VIEWS,
  PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D,
  paidViewsLast30Days,
  safeViewWeight,
  sectionPath,
  viewMonth,
} from '@/lib/free-views'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

const VALID_EVENT_TYPES = ['impression', 'accept', 'reject', 'dismiss', 'custom']
const VALID_DEVICES = new Set(['mobile', 'tablet', 'desktop'])
const MAX_WEIGHTED_EVENTS_PER_REQUEST = 3

// 30 requests per minute per IP (one page load = ~2 requests max)
const trackRateLimit = new RateLimit({
  name: 'v1-track',
  windowMs: 60 * 1000,
  maxRequests: 30,
})

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  )
}

// Validate UUID format (used for both userId and bannerId)
function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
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

    const body = await request.json()
    const { userId, bannerId, events } = body

    if (!userId || !isValidUuid(userId)) {
      console.warn('[TRACK] Invalid userId:', userId)
      return NextResponse.json(
        { error: 'Invalid user ID' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    if (!events || !Array.isArray(events) || events.length === 0 || events.length > 10) {
      console.warn('[TRACK] Invalid events payload:', { events })
      return NextResponse.json(
        { error: 'Invalid events (1-10 required)' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const supabase = getSupabase()

    // Validate the user is on a plan that includes analytics (pro/enterprise).
    // Team-aware, same rule as banner.js: a member uses the team owner's plan.
    const tier = await getEffectivePlanTier(supabase, userId)
    if (tier === 'free') {
      // Free accounts get no analytics, but their banner views are counted
      // against the monthly free allowance (one row per banner per month).
      const safeFreeBannerId = bannerId && isValidUuid(bannerId) ? bannerId : null
      const view = events.find((e: { type?: unknown }) => e?.type === FREE_VIEW_EVENT)
      if (view && safeFreeBannerId) {
        // Only count a banner that really belongs to this account, so a made-up
        // request cannot create rows or add to someone else's count.
        const { data: ownBanner } = await supabase
          .from('SimpleBanners')
          .select('id')
          .eq('id', safeFreeBannerId)
          .eq('userId', userId)
          .maybeSingle()
        if (!ownBanner) {
          return NextResponse.json({ success: false, reason: 'unknown_banner' }, { status: 200, headers: CORS_HEADERS })
        }
        // Weight 20 is only honoured once this banner is half-way to sampling.
        let freeWeight = 1
        if (safeViewWeight(view.weight) > 1) {
          const { data: countRow } = await supabase
            .from('free_view_counts')
            .select('views')
            .eq('user_id', userId)
            .eq('banner_id', safeFreeBannerId)
            .eq('month', viewMonth())
            .maybeSingle()
          if ((Number(countRow?.views) || 0) >= FREE_WEIGHT_ACCEPT_FROM_VIEWS) freeWeight = safeViewWeight(view.weight)
        }
        const { error } = await supabase.rpc('increment_free_view', {
          p_user_id: userId,
          p_banner_id: safeFreeBannerId,
          p_month: viewMonth(),
          p_weight: freeWeight,
        })
        if (error) {
          console.error('[TRACK] free view RPC failed:', { userId, bannerId: safeFreeBannerId, error: error.message })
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

    // Validate bannerId format if provided
    const safeBannerId = bannerId && isValidUuid(bannerId) ? bannerId : null

    // Build all RPC calls first, then fire in parallel
    const rpcCalls: PromiseLike<{ event: string; type: 'stat' | 'visitor' | 'a11y'; error: any }>[] = []

    // A sampled page view sends at most an impression and a decision. Capping
    // weighted events per request limits how far a forged request can inflate
    // an account's numbers.
    let weightedEvents = 0

    // Weight 20 is only honoured for a banner that is really busy. One lookup,
    // and only when some event claims it, so ordinary banners cost nothing extra.
    const claimsWeight = events.some((e: { type?: unknown; weight?: unknown }) =>
      e && typeof e.type === 'string' && !isA11yTrackEvent(e.type) && safeViewWeight(e.weight) > 1)
    const honourWeight = claimsWeight && safeBannerId
      ? (await paidViewsLast30Days(supabase, userId, safeBannerId)) >= PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D
      : false

    for (const event of events) {
      if (!event.type || (!VALID_EVENT_TYPES.includes(event.type) && !isA11yTrackEvent(event.type))) {
        console.warn('[TRACK] Skipping invalid event type:', event.type)
        continue
      }

      if (isA11yTrackEvent(event.type)) {
        rpcCalls.push(
          supabase.rpc('increment_a11y_stat', {
            p_user_id: userId,
            p_date: today,
            p_event_type: event.type,
            p_banner_id: safeBannerId,
          }).then(r => ({ event: event.type, type: 'a11y' as const, error: r.error }))
        )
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
      const cleanPagePath = (typeof event.pagePath === 'string')
        ? event.pagePath.replace(/[<>"']/g, '').slice(0, 200) : '/'
      // High-traffic banners report 1 page view in N; each event counts for N
      // and pages are stored by section so the table stays small.
      let weight = honourWeight ? safeViewWeight(event.weight) : 1
      if (weight > 1 && ++weightedEvents > MAX_WEIGHTED_EVENTS_PER_REQUEST) weight = 1
      const safePagePath = weight > 1 ? sectionPath(cleanPagePath) : cleanPagePath

      rpcCalls.push(
        supabase.rpc('record_banner_stat', {
          p_user_id: userId,
          p_date: today,
          p_event_type: eventType,
          p_decision_time_ms: decisionTime,
          p_is_returning: Boolean(event.isReturning),
          p_banner_id: safeBannerId,
          p_gpc: safeGpc,
          p_weight: weight
        }).then(r => ({ event: eventType, type: 'stat' as const, error: r.error }))
      )

      rpcCalls.push(
        supabase.rpc('record_banner_visitor', {
          p_user_id: userId,
          p_banner_id: safeBannerId,
          p_date: today,
          p_event_type: eventType,
          p_source: safeSource,
          p_device: safeDevice,
          p_country: safeCountry,
          p_page_path: safePagePath,
          p_decision_time_ms: decisionTime,
          p_gpc: safeGpc,
          p_weight: weight
        }).then(r => ({ event: eventType, type: 'visitor' as const, error: r.error }))
      )
    }

    // Fire all RPCs in parallel (up to 20 calls for a full batch of 10 events)
    const results = await Promise.all(rpcCalls)
    for (const r of results) {
      if (r.error) {
        console.error(`[TRACK] ${r.type} RPC failed:`, { userId, bannerId: safeBannerId, event: r.event, error: r.error.message })
      }
    }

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
