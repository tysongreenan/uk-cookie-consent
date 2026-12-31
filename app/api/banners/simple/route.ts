import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { createClient } from '@supabase/supabase-js'
import { canCreateBanner, getBannerLimit, canUseLayout } from '@/lib/plan-restrictions'
import { PLAN_SETTINGS, isMeteredPlan } from '@/lib/plan-settings'
import { PlanTier } from '@/types'
import { logActivity, AuditAction } from '@/lib/audit-log'
import { getBannerAccessScope } from '@/lib/banner-access'
import { capturePlanned, captureServerException, identityForUser } from '@/lib/posthog-server'
import { planServerCapture } from '@/lib/posthog-identity'
import { parseAccessibilityForSave } from '@/lib/accessibility'

const supabase = createClient(
  (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co"),
  process.env.SUPABASE_SERVICE_ROLE_KEY || (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY || "placeholder-key")
)

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check banner limit for user's plan
    const userTier = (session.user.planTier || 'free') as PlanTier
    const { data: existingBanners } = await supabase.rpc('get_banners_simple', {
      user_id: session.user.id
    })
    const currentCount = existingBanners?.length || 0

    if (!canCreateBanner(userTier, currentCount)) {
      const limit = getBannerLimit(userTier)
      return NextResponse.json({
        error: `You've reached the ${limit} banner limit on the ${isMeteredPlan(userTier) ? PLAN_SETTINGS[userTier].name : 'Free'} plan. Upgrade to Pro for unlimited banners.`,
        upgradeRequired: true
      }, { status: 403 })
    }

    const bannerData = await request.json()
    console.log('🎯 Simple Save: Banner data received:', JSON.stringify(bannerData).slice(0, 200))

    // Validate required fields
    if (!bannerData.name && !bannerData.config?.name) {
      return NextResponse.json({ error: 'Banner name is required' }, { status: 400 })
    }

    // Extract banner name and config
    const bannerName = bannerData.name || bannerData.config?.name || 'Untitled Banner'
    const bannerConfig = bannerData.config || bannerData
    const accessibilitySave = parseAccessibilityForSave(bannerConfig)
    if (!accessibilitySave.ok) {
      return NextResponse.json({ error: accessibilitySave.error }, { status: 400 })
    }

    // Validate layout/position against user's plan
    const requestedLayout = bannerConfig.position
    if (requestedLayout && !canUseLayout(userTier, requestedLayout)) {
      return NextResponse.json({
        error: `The "${requestedLayout}" layout is not available on your current plan. Upgrade to Pro to unlock all layouts.`,
        upgradeRequired: true
      }, { status: 403 })
    }

    // Generate banner ID and code
    const bannerId = crypto.randomUUID()
    const code = `<div id="cookie-banner-${bannerId}">
  <div style="position: fixed; bottom: 0; left: 0; right: 0; background: #333; color: white; padding: 20px; z-index: 9999;">
    <h3>Cookie Consent</h3>
    <p>We use cookies to improve your experience. Please accept to continue.</p>
    <button onclick="acceptCookies()" style="background: #007bff; color: white; border: none; padding: 10px 20px; margin-right: 10px;">Accept All</button>
    <button onclick="rejectCookies()" style="background: #6c757d; color: white; border: none; padding: 10px 20px;">Reject All</button>
  </div>
</div>

<script>
function acceptCookies() {
  document.getElementById('cookie-banner-${bannerId}').style.display = 'none';
  localStorage.setItem('cookieConsent', 'accepted');
}

function rejectCookies() {
  document.getElementById('cookie-banner-${bannerId}').style.display = 'none';
  localStorage.setItem('cookieConsent', 'rejected');
}
</script>`

    // Create banner using direct SQL to bypass RLS issues
    const { data, error } = await supabase.rpc('create_banner_simple', {
      banner_id: bannerId,
      banner_name: bannerName,
      banner_config: bannerConfig,
      banner_code: code,
      user_id: session.user.id
    })

    if (error) {
      console.error('❌ Simple Save: Error creating banner:', error)
      return NextResponse.json({ error: 'Failed to create banner' }, { status: 500 })
    }

    console.log('✅ Simple Save: Banner created successfully:', bannerId)
    logActivity(session.user.id, AuditAction.BANNER_CREATE, request, { bannerId, bannerName })

    const identity = await identityForUser(session.user.id, request)
    const source = typeof bannerData.source === 'string' ? bannerData.source : undefined
    void capturePlanned(
      planServerCapture({
        distinctId: identity.distinctId,
        anonDistinctId: identity.anonDistinctId,
        sessionId: identity.sessionId,
        event: 'banner_created',
        properties: {
          banner_id: bannerId,
          banner_name: bannerName,
          user_id: session.user.id,
          is_first_banner: currentCount === 0,
          plan_tier: userTier,
          ...(source ? { source } : {}),
        },
      })
    )

    return NextResponse.json({
      success: true,
      bannerId,
      code,
      // Left out when the list couldn't be read: unknown is not "first".
      isFirstBanner: existingBanners ? existingBanners.length === 0 : undefined,
      message: 'Banner saved successfully!'
    })

  } catch (error) {
    console.error('❌ Simple Save: Unexpected error:', error)
    void captureServerException(error, 'anonymous', { context: 'banner_create_api' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userIds: memberIds, isTeamWorkspace } = await getBannerAccessScope(
      supabase,
      session.user.id,
      session.user.currentTeamId
    )

    if (isTeamWorkspace) {
      const { data, error } = await supabase
        .from('SimpleBanners')
        .select('*')
        .in('userId', memberIds)
        .order('createdAt', { ascending: false })

      if (error) {
        console.error('❌ Simple Get: Error fetching team banners:', error)
        return NextResponse.json({ error: 'Failed to fetch banners' }, { status: 500 })
      }

      // Coalesce null isActive to true (matches RPC behavior)
      const banners = (data || []).map((b: any) => ({
        ...b,
        isActive: b.isActive ?? true
      }))

      return NextResponse.json({ banners })
    }

    // Personal workspace — fetch only the user's own banners
    const { data, error } = await supabase.rpc('get_banners_simple', {
      user_id: session.user.id
    })

    if (error) {
      console.error('❌ Simple Get: Error fetching banners:', error)
      return NextResponse.json({ error: 'Failed to fetch banners' }, { status: 500 })
    }

    return NextResponse.json({ banners: data || [] })

  } catch (error) {
    console.error('❌ Simple Get: Unexpected error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
