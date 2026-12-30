/**
 * Public consent log endpoint — called by the banner script on visitor consent.
 *
 * POST /api/v1/consent-log
 *   Records a consent decision into consent_records.
 *   Checks plan access (hasConsentLogs) with feature-freeze logic.
 *
 * These records are the customer's legal proof, and the browser never hears
 * about a refusal. When we can't tell whether a record is real, keep it.
 */

import { randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { MemoryRateLimit } from '@/lib/memory-rate-limit'
import { canAccessFeatureWithFreeze } from '@/lib/plan-restrictions'
import { cleanPagePath, isUuid, readJsonObject, type Plan } from '@/lib/visitor-endpoint'
import { getBannerAccess } from '@/lib/visitor-lookups'
import type { PlanTier } from '@/types'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

const VALID_DECISIONS = ['accept', 'reject', 'custom']

// Every version of the script sends exactly these three, true or false.
const CATEGORY_KEYS = ['analytics', 'marketing', 'functionality'] as const

// A real record is about 500 bytes.
const MAX_BODY_BYTES = 4 * 1024

// Per address and per server. Many shoppers can share one address (an office, a
// phone carrier), so this leaves plenty of room above what one address sends.
const consentLogRateLimit = new MemoryRateLimit({
  windowMs: 60 * 1000,
  maxRequests: 120,
})

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  )
}

const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: CORS_HEADERS })

function refuse(reason: string, status = 200) {
  console.warn('[CONSENT-LOG] Refused:', reason)
  return reply(status === 200 ? { success: false, reason } : { error: reason }, status)
}

function readCategories(value: unknown): Record<string, boolean> | null {
  if (!value || typeof value !== 'object') return null
  const given = value as Record<string, unknown>
  const categories: Record<string, boolean> = {}
  for (const key of CATEGORY_KEYS) {
    const choice = given[key]
    if (typeof choice !== 'boolean') return null
    categories[key] = choice
  }
  return categories
}

const hasConsentLogs = ({ plans }: { plans: Plan[] }) => plans.some((plan) =>
  canAccessFeatureWithFreeze(plan.tier as PlanTier, 'hasConsentLogs', plan.featureFreezeDate))

async function isRateLimited(request: NextRequest): Promise<boolean> {
  try {
    return !(await consentLogRateLimit.check(request)).allowed
  } catch (error) {
    console.error('[CONSENT-LOG] Rate limit check failed, keeping the record:', error)
    return false
  }
}

export async function POST(request: NextRequest) {
  try {
    if (await isRateLimited(request)) return refuse('Rate limit exceeded', 429)

    const body = await readJsonObject(request, MAX_BODY_BYTES)
    if (!body) return refuse('Invalid body', 400)

    const { bannerId, userId, consentId, hashedCookieId, decision, country } = body
    const categories = readCategories(body.categories)

    if (!isUuid(userId)) return refuse('Invalid userId (must be UUID)', 400)
    if (!isUuid(bannerId)) return refuse('Invalid bannerId (must be UUID)', 400)
    if (!isUuid(consentId)) return refuse('Invalid consentId (must be UUID)', 400)
    if (typeof hashedCookieId !== 'string' || !/^[0-9a-f]{64}$/i.test(hashedCookieId)) {
      return refuse('Invalid hashedCookieId (must be 64-char hex string)', 400)
    }
    if (typeof decision !== 'string' || !VALID_DECISIONS.includes(decision)) {
      return refuse('Invalid decision (must be accept, reject, or custom)', 400)
    }
    if (!categories) {
      return refuse('Invalid categories (analytics, marketing and functionality must be true or false)', 400)
    }

    // Country comes from this request's own IP header. banner.js no longer sends
    // one (it is cached and shared between visitors); the body is a fallback for
    // copies of the script that browsers saved before that.
    // Normalize instead of reject: a consent record with an unknown country is
    // far better than a dropped Law 25 proof-of-consent record.
    const safeCountry = [request.headers.get('x-vercel-ip-country'), country]
      .find((c): c is string => typeof c === 'string' && /^[A-Z]{2}$/.test(c)) ?? 'unknown'

    const supabase = getSupabase()
    const access = await getBannerAccess(supabase, userId, bannerId, hasConsentLogs)

    if (access.status === 'ok') {
      if (!hasConsentLogs(access)) return refuse('plan_required')
    } else if (access.status === 'lookup_failed') {
      console.error('[CONSENT-LOG] Lookup failed, keeping the record unchecked:', { userId, bannerId, error: access.error })
    } else {
      return refuse(access.status)
    }

    // The id is made here so a retry can't save the same record twice.
    const record = {
      id: randomUUID(),
      banner_id: bannerId,
      user_id: userId,
      team_id: access.teamId,
      consent_id: consentId,
      hashed_cookie_id: hashedCookieId,
      recorded_at: new Date().toISOString(),
      decision,
      categories,
      country: safeCountry,
      page_path: cleanPagePath(body.pagePath),
    }
    const save = async () => (await supabase.from('consent_records').insert(record)).error
    let insertError = await save()
    if (insertError) {
      insertError = await save()
      // Unique violation: the first try did get through.
      if (insertError?.code === '23505') insertError = null
    }

    if (insertError) {
      console.error('[CONSENT-LOG] Insert failed twice:', { userId, bannerId, error: insertError.message })
      return reply({ success: false }, 500)
    }
    return reply({ success: true })
  } catch (error) {
    console.error('[CONSENT-LOG] Unexpected error:', error)
    return reply({ success: false }, 500)
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  })
}
