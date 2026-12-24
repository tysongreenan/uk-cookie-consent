import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { applyGeoRule } from '@/lib/geo-rules'
import { generateBannerHTML, generateBannerCSS, generateBannerJS, generateConsentInitScript } from '@/lib/banner-generator'
import { hardenBannerConfig } from '@/lib/banner-config-security'
import { RateLimit } from '@/lib/rate-limit'
import { SECURITY_HEADERS } from '@/lib/security-validation'
import { canAccessFeatureWithFreeze } from '@/lib/plan-restrictions'
import { generateA11yLoaderScript, resolveA11yRuntimeConfig } from '@/lib/accessibility'
import { PlanTier } from '@/types'
import { buildFreeViewCounterJs, paidSampleWeightFor, paidViewsLast30Days, viewMonth, viewWeightFor } from '@/lib/free-views'
// NOTE: In-memory banner cache removed intentionally.
// On Vercel serverless, each instance has its own memory — invalidating cache
// on one instance doesn't clear others, causing stale banners after updates.
//
// Caching strategy (cost control — this endpoint is hit on every page view of
// every customer site, so uncached it dominates our function invocations):
// - Vercel CDN caches each (bannerId, country, region, GPC) variant for
//   s-maxage seconds. Cache hits are served from the edge and never invoke
//   this function. The Vary header keys the cache on exactly the request
//   headers that change the generated script.
// - Browsers cache for 1 hour (max-age=3600), then revalidate via ETag (database
//   updatedAt). A returning visitor can therefore see an edit up to an hour late;
//   the edge copy (5 min) is purged on every edit, so new visitors see it in seconds.
// - Every cacheable response carries a `banner-<id>` cache tag; banner writes
//   purge it via lib/banner-cache.ts, so edits reach new page loads in seconds.
//   Even if the purge fails, TTLs are bounded and deterministic: the edge is
//   fresh within ~6 minutes (CDN 300s + one SWR serve) and any browser within
//   ~1 hour more, unlike per-instance memory which could stay stale indefinitely.
// - ?nocache=1 bypasses all caching (used by the builder and for support/testing).
const CACHE_VARY = 'x-vercel-ip-country, x-vercel-ip-country-region, sec-gpc'
const BROWSER_CACHE_CONTROL = 'public, max-age=3600'
const VERCEL_CDN_CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=60'
const NO_STORE_CACHE_CONTROL = 'private, no-cache, no-store, must-revalidate'

// Lazy initialization to avoid build-time errors and ensure service role key is used
function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  // Use service role key for public banner access (bypasses RLS)
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY

  if (!url || !key) {
    throw new Error('Supabase configuration is missing')
  }

  return createClient(url, key, {
    global: {
      headers: {
        // Bypass Supabase/PostgREST/Kong caching to always get fresh data
        'Cache-Control': 'no-cache, no-store',
        'x-request-id': `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      }
    }
  })
}

// Rate limiter: 100 requests per minute per IP (generous for legitimate use)
const bannerScriptRateLimit = new RateLimit({
  name: 'banner-script',
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100, // 100 requests per minute
})

// Validate banner ID format (UUID v4)
function isValidBannerId(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(id)
}

export const dynamic = 'force-dynamic'
// force-dynamic alone does not stop Next 14 from saving every Supabase read in
// its fetch cache. The random x-request-id above made each one a new entry that
// was never read again (billed as Runtime Cache Writes since Dec 2026), and the
// rate-limit answer was replayed from cache instead of being checked.
export const fetchCache = 'force-no-store'

export async function GET(request: NextRequest) {
  try {
    // Check rate limit
    const rateLimitResult = await bannerScriptRateLimit.check(request)
    if (!rateLimitResult.allowed) {
      return new NextResponse('console.error("Cookie Banner: Rate limit exceeded. Please try again later.");', {
        status: 429,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'X-RateLimit-Limit': '100',
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': rateLimitResult.resetTime.toString(),
          'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString(),
          ...SECURITY_HEADERS,
        },
      })
    }

    const { searchParams } = new URL(request.url)
    const bannerId = searchParams.get('id')
    // Explicit cache bypass for builder pushes and support/testing.
    // (The differing query string already gives it a separate CDN cache key;
    // no-store keeps that key from being cached at all.)
    const noCache = searchParams.get('nocache') !== null
    const browserCacheControl = noCache ? NO_STORE_CACHE_CONTROL : BROWSER_CACHE_CONTROL
    const cdnCacheControl = noCache ? 'no-store' : VERCEL_CDN_CACHE_CONTROL

    if (!bannerId) {
      return new NextResponse('console.error("Cookie Banner: Missing banner ID");', { 
        status: 400,
        headers: { 
          'Content-Type': 'application/javascript; charset=utf-8',
          ...SECURITY_HEADERS,
        }
      })
    }

    // Validate banner ID format to prevent injection attacks
    if (!isValidBannerId(bannerId)) {
      return new NextResponse('console.error("Cookie Banner: Invalid banner ID format");', { 
        status: 400,
        headers: { 
          'Content-Type': 'application/javascript; charset=utf-8',
          ...SECURITY_HEADERS,
        }
      })
    }
    
    // Fetch updatedAt from DB for ETag generation
    // This is the source of truth for cache invalidation across serverless instances
    const supabase = getSupabaseClient()

    // Quick query to get just updatedAt for ETag
    let updatedAt: number | null = null
    const { data: bannerMeta } = await supabase
      .from('SimpleBanners')
      .select('"updatedAt"')
      .eq('id', bannerId)
      .single()

    if (bannerMeta?.updatedAt) {
      updatedAt = new Date(bannerMeta.updatedAt).getTime()
    }

    // Generate ETag based on database updatedAt + geo data (source of truth)
    // Geo data is included because the same banner serves different JS to different regions
    const earlyGeoCountry = request.headers.get('x-vercel-ip-country') || 'unknown'
    const earlyGeoRegion = request.headers.get('x-vercel-ip-country-region') || ''
    // Include the deploy SHA so a new Vercel deploy invalidates every browser's
    // cached banner.js — generator-code fixes reach all customer sites on the
    // next page load without anyone needing to re-publish their banner.
    const deployVersion = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || 'dev'
    const etag = updatedAt
      ? `"${bannerId}-${updatedAt}-${earlyGeoCountry}-${earlyGeoRegion}-${deployVersion}"`
      : `"${bannerId}-${Date.now()}-${earlyGeoCountry}-${earlyGeoRegion}-${deployVersion}"`
    const ifNoneMatch = request.headers.get('if-none-match')

    // If client has matching ETag (same updatedAt + same geo), return 304 Not Modified
    // The ETag is based on database timestamp, so this works correctly across serverless instances
    if (ifNoneMatch === etag && updatedAt) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          'ETag': etag,
          'Cache-Control': browserCacheControl,
          'Vary': CACHE_VARY,
          'X-Cache': 'NOT-MODIFIED',
          ...SECURITY_HEADERS,
        },
      })
    }

    // Fetch full banner from database
    // No in-memory cache — every request gets fresh data from DB, with ETag/304 for browser caching
    // Try SimpleBanners first (new system)
    let banner: any = null
    let error: any = null
    
    // First try SimpleBanners table
    const { data: simpleBanner, error: simpleError } = await supabase
      .from('SimpleBanners')
      .select('id, name, config, "isActive", "updatedAt", "userId"')
      .eq('id', bannerId)
      .single()

    if (!simpleError && simpleBanner) {
      banner = simpleBanner
    } else {
      error = simpleError
    }
    
    if (error || !banner) {
      console.error('Banner fetch error:', error)
      return new NextResponse(
        `console.error("[Cookie Banner] No banner found for id " + ${JSON.stringify(bannerId)} + ". Check that the id= in your <script> tag matches a banner in your dashboard.");`,
        {
          status: 404,
          headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            // Cache misses briefly so a live site with a bad/deleted ID can't
            // hammer the origin; a newly created banner is picked up within 60s
            'Cache-Control': noCache ? NO_STORE_CACHE_CONTROL : 'public, max-age=60',
            'Vercel-CDN-Cache-Control': noCache ? 'no-store' : 'public, s-maxage=60',
            'Vercel-Cache-Tag': `banner-${bannerId}`,
            ...SECURITY_HEADERS,
          }
        }
      )
    }
    
    // Use updatedAt from banner (already fetched above)
    // Reuse earlyGeoCountry/earlyGeoRegion from above for consistent ETag format
    const bannerUpdatedAt = banner.updatedAt ? new Date(banner.updatedAt).getTime() : Date.now()
    const finalEtag = `"${bannerId}-${bannerUpdatedAt}-${earlyGeoCountry}-${earlyGeoRegion}-${deployVersion}"`
    
    if (banner.isActive === false) {
      // Check if client has cached version (304 Not Modified)
      if (ifNoneMatch === finalEtag) {
        return new NextResponse(null, {
          status: 304,
          headers: {
            'ETag': finalEtag,
            'Cache-Control': browserCacheControl,
            'Vary': CACHE_VARY,
            ...SECURITY_HEADERS,
          },
        })
      }
      
      const inactiveMessage =
        `console.warn("[Cookie Banner] " + ${JSON.stringify(banner.name || 'Unnamed banner')} +
          " (id: " + ${JSON.stringify(bannerId)} + ") is currently disabled. " +
          "Enable it in your dashboard at https://cookie-banner.ca/dashboard, " +
          "or update the id= in your <script> tag to a different banner.");`
      return new NextResponse(inactiveMessage, {
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          // Short browser cache: the owner may switch the banner back on.
          'Cache-Control': noCache ? NO_STORE_CACHE_CONTROL : 'public, max-age=60',
          'Vercel-CDN-Cache-Control': cdnCacheControl,
          'Vercel-Cache-Tag': `banner-${bannerId}`,
          'Vary': CACHE_VARY,
          'ETag': finalEtag,
          'X-Cache': 'MISS',
          ...SECURITY_HEADERS,
        }
      })
    }
    
    let config = typeof banner.config === 'string'
      ? JSON.parse(banner.config)
      : banner.config
    // Handle double-nested configs (older format stores { name, config: { ...actual } })
    if (config.config && typeof config.config === 'object') {
      config = { ...config.config, ...config, config: undefined }
    }

    hardenBannerConfig(config)

    // Resolve the banner owner's plan with THIS request's service-role client.
    // Do not use resolveEffectivePlan here — that module keeps a process-level
    // Supabase client that can fail to read planTier (and fall back to free),
    // which incorrectly re-enables "Powered by" and disables analytics for Pro.
    // Team-aware: if the owner is in someone else's workspace, use the
    // workspace owner's plan (same signal as lib/auth.ts).
    let ownerPlanTier = 'free'
    let ownerFeatureFreezeDate: string | null = null
    // A failed lookup falls back to free (no geo rules, branding on). Don't let the CDN or
    // browser keep that degraded script. A missing row (PGRST116) is a real answer, not a failure:
    // caching it keeps an orphaned banner from hitting the database on every page view.
    let planLookupFailed = false
    const lookupFailed = (e: { code?: string } | null) => Boolean(e && e.code !== 'PGRST116')
    const bannerUserId = banner.userId || null
    if (bannerUserId) {
      const { data: bannerOwner, error: ownerError } = await supabase
        .from('User')
        .select('currentTeamId, planTier, featureFreezeDate')
        .eq('id', bannerUserId)
        .single()

      if (ownerError) {
        if (lookupFailed(ownerError)) planLookupFailed = true
        console.error('[BANNER.JS] Failed to load banner owner plan:', ownerError)
      } else if (bannerOwner) {
        ownerPlanTier = bannerOwner.planTier || 'free'
        ownerFeatureFreezeDate = bannerOwner.featureFreezeDate || null

        if (bannerOwner.currentTeamId) {
          const { data: team, error: teamError } = await supabase
            .from('Team')
            .select('owner_id')
            .eq('id', bannerOwner.currentTeamId)
            .single()
          if (lookupFailed(teamError)) planLookupFailed = true

          if (team?.owner_id && team.owner_id !== bannerUserId) {
            const { data: teamOwner, error: teamOwnerError } = await supabase
              .from('User')
              .select('planTier, featureFreezeDate')
              .eq('id', team.owner_id)
              .single()
            if (lookupFailed(teamOwnerError)) planLookupFailed = true
            if (teamOwner?.planTier) {
              ownerPlanTier = teamOwner.planTier
              ownerFeatureFreezeDate = teamOwner.featureFreezeDate || null
            }
          }
        }
      }
    }

    // Free always shows "Powered by" branding. Paid plans never do — branding
    // removal is a Pro benefit and must apply automatically (no opt-in toggle
    // required). Existing paid banners often still have showPoweredBy: true
    // from the old default; ignore that flag for paid owners.
    const showBranding = ownerPlanTier === 'free'

    // Strip GA4 integration for free users (server-side enforcement)
    if (ownerPlanTier === 'free' && config.integrations?.googleAnalytics) {
      config.integrations.googleAnalytics.enabled = false
    }

    // Strip TCF integration for users without TCF support (server-side enforcement)
    const hasTcfSupport = canAccessFeatureWithFreeze(
      ownerPlanTier as PlanTier,
      'hasTcfSupport',
      ownerFeatureFreezeDate
    )
    if (!hasTcfSupport && config.integrations?.tcf?.enabled) {
      config.integrations.tcf = undefined
    }

    // Geo-targeting: read Vercel geo headers and apply matching rule overrides
    // Only apply geo rules for paid plans (server-side enforcement)
    const visitorCountry = request.headers.get('x-vercel-ip-country') || ''
    const visitorRegion = request.headers.get('x-vercel-ip-country-region') || ''
    const geoRules = ownerPlanTier !== 'free' ? (config.geoRules || []) : []
    applyGeoRule(config, geoRules, visitorCountry, visitorRegion)

    // Accessibility Menu (server-side plan enforcement, same pattern as TCF).
    // Every tier gets the menu; only Pro Annual / Enterprise get customization and
    // no branding. The freeze policy excludes lifetime from customization.
    // A11Y_MENU_DISABLED=1 is the global kill switch (no customer-side change).
    let a11yLoaderJs = ''
    if (process.env.A11Y_MENU_DISABLED !== '1' && config.accessibility?.enabled) {
      const hasA11yMenu = canAccessFeatureWithFreeze(ownerPlanTier as PlanTier, 'hasAccessibilityMenu', ownerFeatureFreezeDate)
      const hasA11yCustomization = canAccessFeatureWithFreeze(
        ownerPlanTier as PlanTier,
        'hasAccessibilityCustomization',
        ownerFeatureFreezeDate
      )
      if (hasA11yMenu) {
        const a11yBaseUrl = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca').replace(/\/$/, '')
        const a11yRuntime = resolveA11yRuntimeConfig(config, { customization: hasA11yCustomization, baseUrl: a11yBaseUrl })
        if (a11yRuntime) a11yLoaderJs = generateA11yLoaderScript(a11yRuntime, { baseUrl: a11yBaseUrl })
      }
    }

    // Generate all components
    const html = generateBannerHTML(config, { showBranding })
    const css = generateBannerCSS(config)
    const js = generateBannerJS(config)
    const consentInit = generateConsentInitScript(config)
    
    // Extract the inner JS from the consent init script tag
    const consentInitJs = consentInit
      .replace(/<script[^>]*>/i, '')
      .replace(/<\/script>/i, '')
      .trim()

    // Build internal analytics tracking code (only when analytics is enabled)
    // Analytics is automatically enabled for pro/enterprise plans
    const analyticsUserId = (ownerPlanTier !== 'free') ? (bannerUserId || '') : ''
    // Server-side GPC detection via Sec-GPC header (W3C spec Section 3.3)
    const secGpc = request.headers.get('sec-gpc') === '1'

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca'

    // Free owners: count banner views against the monthly allowance. Busy sites
    // that are already far past it are sampled, so they cost fewer requests.
    // A failed lookup is not an error for the visitor: count every view.
    let freeViewCounterJs = ''
    if (ownerPlanTier === 'free' && bannerUserId && !planLookupFailed) {
      const freeViewMonth = viewMonth()
      let viewsThisMonth = 0
      try {
        const { data: viewRow } = await supabase
          .from('free_view_counts')
          .select('views')
          .eq('user_id', bannerUserId)
          .eq('banner_id', bannerId)
          .eq('month', freeViewMonth)
          .maybeSingle()
        viewsThisMonth = Number(viewRow?.views) || 0
      } catch {
        viewsThisMonth = 0
      }
      freeViewCounterJs = buildFreeViewCounterJs({
        userId: bannerUserId,
        bannerId,
        weight: viewWeightFor(viewsThisMonth),
        trackUrl: baseUrl + '/api/v1/track',
        month: freeViewMonth,
      })
    }

    // Paid owners: a banner with very high traffic reports 1 page view in N.
    // A failed lookup means no sampling (every event is reported, as before).
    let paidSampleWeight = 1
    if (analyticsUserId) {
      paidSampleWeight = paidSampleWeightFor(await paidViewsLast30Days(supabase, analyticsUserId, bannerId))
    }

    const internalAnalyticsJs = `${freeViewCounterJs}
  // Server-side GPC detection (Sec-GPC header) — defense-in-depth alongside client-side navigator.globalPrivacyControl
  window.__cbServerGpc = ${secGpc};

  // Internal Analytics Tracking
  var _cbAnalyticsUserId = ${JSON.stringify(analyticsUserId)};
  var _cbAnalyticsBannerId = ${JSON.stringify(bannerId)};
  var _cbTrackUrl = ${JSON.stringify(baseUrl + '/api/v1/track')};
  var _cbBannerShownAt = 0;
  var _cbEventQueue = [];
  // High-traffic banners: this page view is either reported in full (each event
  // counting for _cbSampleWeight) or not at all, so accept/reject rates stay true.
  var _cbSampleWeight = ${paidSampleWeight};
  var _cbSampled = _cbSampleWeight <= 1 || Math.random() * _cbSampleWeight < 1;

  // Visitor dimension collection
  var _cbSource = (function() {
    try {
      var params = new URLSearchParams(location.search);
      var utm = params.get('utm_source');
      if (utm) return utm.toLowerCase().slice(0, 50);
      var ref = document.referrer;
      if (!ref) return 'direct';
      var host = new URL(ref).hostname.replace('www.', '');
      if (host.indexOf('google') !== -1) return 'google';
      if (host.indexOf('facebook') !== -1 || host.indexOf('fb.') !== -1) return 'facebook';
      if (host.indexOf('twitter') !== -1 || host === 'x.com' || host === 't.co') return 'twitter';
      if (host.indexOf('linkedin') !== -1) return 'linkedin';
      if (host.indexOf('bing') !== -1) return 'bing';
      if (host.indexOf('youtube') !== -1) return 'youtube';
      return host.slice(0, 50);
    } catch(e) { return 'direct'; }
  })();
  var _cbDevice = screen.width < 768 ? 'mobile' : (screen.width < 1024 ? 'tablet' : 'desktop');
  var _cbCountry = ${JSON.stringify(visitorCountry || 'unknown')};
  var _cbPagePath = location.pathname.slice(0, 200);

  function _cbQueueEvent(type, extra) {
    if (!_cbAnalyticsUserId) {
      console.debug('[CookieBanner] Analytics skipped: no userId (free plan or missing owner)');
      return;
    }
    if (!_cbAnalyticsBannerId) {
      console.warn('[CookieBanner] Analytics skipped: no bannerId');
      return;
    }
    // Accessibility Menu events are rare and counted one by one: never sampled.
    var isA11yEvent = String(type).indexOf('a11y_') === 0;
    if (!_cbSampled && !isA11yEvent) return;
    console.debug('[CookieBanner] Queuing event:', type, 'banner:', _cbAnalyticsBannerId);
    var evt = { type: type, source: _cbSource, device: _cbDevice, country: _cbCountry, pagePath: _cbPagePath, gpc: !!window.__cbGpcActive };
    if (_cbSampleWeight > 1 && !isA11yEvent) evt.weight = _cbSampleWeight;
    if (extra) {
      if (extra.decisionTime) evt.decisionTime = extra.decisionTime;
      if (extra.isReturning) evt.isReturning = true;
    }
    _cbEventQueue.push(evt);
    // Decision events (accept/reject/dismiss) flush immediately via sendBeacon
    // because saveConsent() loads third-party scripts that may trigger page reloads,
    // and a deferred flush would be killed before firing. Queued impressions ride
    // along in the same request.
    // Impressions do NOT flush on their own timer: they wait for a decision event
    // or the pagehide/visibilitychange beacon, so a plain page view costs at most
    // one /api/v1/track request instead of two.
    if (type !== 'impression') {
      _cbFlushEvents();
    } else if (_cbEventQueue.length >= 5) {
      _cbFlushEvents();
    }
  }

  function _cbFlushEvents() {
    if (_cbEventQueue.length === 0) return;
    var batch = _cbEventQueue.splice(0, 10);
    var payload = JSON.stringify({ userId: _cbAnalyticsUserId, bannerId: _cbAnalyticsBannerId, events: batch });
    try {
      var sent = false;
      if (navigator.sendBeacon) {
        sent = navigator.sendBeacon(_cbTrackUrl, new Blob([payload], { type: 'text/plain' }));
      }
      if (!sent) {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', _cbTrackUrl, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(payload);
      }
    } catch(e) {
      console.error('[CookieBanner] Failed to send analytics:', e);
    }
  }

  // Flush remaining events when page unloads
  if (typeof addEventListener !== 'undefined') {
    addEventListener('visibilitychange', function() {
      if (document.visibilityState === 'hidden') _cbFlushEvents();
    });
    // pagehide is more reliable than visibilitychange for same-tab navigations
    // and page reloads, especially on mobile/tablet browsers and webviews
    addEventListener('pagehide', function() {
      _cbFlushEvents();
    });
  }
`

    // Check if consent logging is enabled for this banner owner
    const hasConsentLogs = canAccessFeatureWithFreeze(
      ownerPlanTier as PlanTier,
      'hasConsentLogs',
      ownerFeatureFreezeDate
    )

    const consentLoggingJs = hasConsentLogs ? `
  // Consent Logging
  var _cbConsentLogUrl = ${JSON.stringify(baseUrl + '/api/v1/consent-log')};
  var _cbConsentLogUserId = ${JSON.stringify(bannerUserId || '')};
  var _cbConsentLogBannerId = ${JSON.stringify(bannerId)};
  var _cbConsentLogCountry = ${JSON.stringify(visitorCountry || 'unknown')};

  function _cbGenerateUUID() {
    // UUID v4 using crypto.getRandomValues
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 1
    var hex = [];
    for (var i = 0; i < 16; i++) {
      hex.push(('0' + bytes[i].toString(16)).slice(-2));
    }
    return hex[0]+hex[1]+hex[2]+hex[3]+'-'+hex[4]+hex[5]+'-'+hex[6]+hex[7]+'-'+hex[8]+hex[9]+'-'+hex[10]+hex[11]+hex[12]+hex[13]+hex[14]+hex[15];
  }

  function _cbHashSHA256(str) {
    var encoder = new TextEncoder();
    var data = encoder.encode(str);
    return crypto.subtle.digest('SHA-256', data).then(function(buffer) {
      var bytes = new Uint8Array(buffer);
      var hex = [];
      for (var i = 0; i < bytes.length; i++) {
        hex.push(('0' + bytes[i].toString(16)).slice(-2));
      }
      return hex.join('');
    });
  }

  function _cbSendConsentLog(decision, categories) {
    if (!_cbConsentLogUserId || !_cbConsentLogBannerId) return;

    var consentId = _cbGenerateUUID();

    // Read the cookie_consent cookie value for hashing
    var cookieMatch = document.cookie.match(/(^|; )cookie_consent=([^;]*)/);
    var cookieValue = cookieMatch ? decodeURIComponent(cookieMatch[2]) : consentId;

    _cbHashSHA256(cookieValue).then(function(hashedCookieId) {
      var payload = JSON.stringify({
        userId: _cbConsentLogUserId,
        bannerId: _cbConsentLogBannerId,
        consentId: consentId,
        hashedCookieId: hashedCookieId,
        decision: decision,
        categories: categories,
        country: _cbConsentLogCountry,
        pagePath: location.pathname.slice(0, 200)
      });

      console.log('[CookieBanner] Your consent reference:', consentId);

      try {
        var sent = false;
        if (navigator.sendBeacon) {
          sent = navigator.sendBeacon(_cbConsentLogUrl, new Blob([payload], { type: 'text/plain' }));
        }
        if (!sent) {
          var xhr = new XMLHttpRequest();
          xhr.open('POST', _cbConsentLogUrl, true);
          xhr.setRequestHeader('Content-Type', 'application/json');
          xhr.send(payload);
        }
      } catch(e) {
        console.error('[CookieBanner] Failed to send consent log:', e);
      }
    }).catch(function(e) {
      console.error('[CookieBanner] Failed to hash cookie ID:', e);
    });
  }
` : ''

    // Combine into a single executable script
    const combinedScript = `
(function() {
  // 1. Initialize Consent Mode (Critical). Server GPC flag first so implied-consent defaults honor Sec-GPC.
  window.__cbServerGpc = ${secGpc};
  ${consentInitJs}

  // 1b. Internal Analytics
  ${internalAnalyticsJs}

  // 1c. Consent Logging
  ${consentLoggingJs}

  // 2. Inject CSS
  // A strict Content-Security-Policy (style-src without 'unsafe-inline') blocks
  // both our <style> tag and every style="" attribute in the banner markup,
  // leaving the banner unstyled. Styles applied through the CSSOM are not
  // subject to CSP, so when we detect the block we fall back to a constructed
  // stylesheet and copy each style attribute into element.style.
  var _cbStyleBlocked = (function() {
    try {
      var probe = document.createElement('style');
      probe.textContent = '#cb-csp-probe{color:red}';
      document.head.appendChild(probe);
      var blocked = !(probe.sheet && probe.sheet.cssRules && probe.sheet.cssRules.length);
      probe.parentNode.removeChild(probe);
      return blocked;
    } catch (e) { return false; }
  })();
  function _cbApplyInlineStyles(root) {
    if (!root || root.nodeType !== 1) return;
    var nodes = root.hasAttribute('style') ? [root] : [];
    var inner = root.querySelectorAll('[style]');
    for (var i = 0; i < inner.length; i++) nodes.push(inner[i]);
    for (var j = 0; j < nodes.length; j++) nodes[j].style.cssText = nodes[j].getAttribute('style');
  }
  if (_cbStyleBlocked && typeof MutationObserver !== 'undefined') {
    // Markup the banner JS injects later (preferences modal, floating button).
    // Only our own containers: copying style attributes on host-page elements
    // would undo the site's CSP for content we don't control.
    var _cbOwnRoots = '#cookie-consent-banner,#cookie-preferences-modal,#cookie-settings-float,#gpc-acknowledgment,#gpc-modal-notice';
    new MutationObserver(function(mutations) {
      for (var m = 0; m < mutations.length; m++) {
        var added = mutations[m].addedNodes;
        for (var n = 0; n < added.length; n++) {
          var el = added[n];
          if (el.nodeType === 1 && el.closest && el.closest(_cbOwnRoots)) {
            _cbApplyInlineStyles(el);
          }
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  var style = document.createElement('style');
  style.textContent = ${JSON.stringify(css)};
  if (_cbStyleBlocked && typeof CSSStyleSheet !== 'undefined' && document.adoptedStyleSheets) {
    var _cbSheet = new CSSStyleSheet();
    _cbSheet.replaceSync(style.textContent);
    document.adoptedStyleSheets = document.adoptedStyleSheets.concat([_cbSheet]);
  } else {
    document.head.appendChild(style);
  }

  // 3. Inject HTML
  // Uses retry logic and MutationObserver for compatibility with page builders
  // (Brizy, Elementor, Divi, etc.) that may rebuild the DOM after initial load
  // Note: bannerHTMLContent is server-generated from trusted config, not user-supplied HTML
  // Hook into trackConsentEvent for internal analytics
  // This runs before the banner JS defines trackConsentEvent, so we
  // set up a global hook that the banner JS will call
  function _cbInternalTrack(action, consentCategories) {
    if (action === 'impression') {
      _cbBannerShownAt = Date.now();
      var isReturning = document.cookie.indexOf('cookie_consent=') !== -1;
      _cbQueueEvent('impression', { isReturning: isReturning });
      if (typeof _cbCountFreeView === 'function') _cbCountFreeView();
    } else if (action === 'accept' || action === 'reject' || action === 'dismiss' || action === 'custom') {
      var decisionTime = _cbBannerShownAt > 0 ? Date.now() - _cbBannerShownAt : null;
      // Stats store custom as accept, so Confirm with every optional category off counts as a reject.
      var statsAction = action;
      if (action === 'custom') {
        var chosen = consentCategories || {};
        if (!chosen.functionality && !chosen.analytics && !chosen.marketing) statsAction = 'reject';
      }
      _cbQueueEvent(statsAction, { decisionTime: decisionTime });

      // Consent logging (only for accept/reject/custom, not dismiss)
      if (action !== 'dismiss' && typeof _cbSendConsentLog === 'function') {
        var cats = consentCategories || {};
        _cbSendConsentLog(action, {
          analytics: !!cats.analytics,
          marketing: !!cats.marketing,
          functionality: !!cats.functionality
        });
      }
    }
  }

  var bannerInjected = false;
  var bannerHTMLContent = ${JSON.stringify(html)};
  var bannerJSInit = function() {
    ${js}
  };

  function injectBannerHTML() {
    if (!document.body) {
      setTimeout(injectBannerHTML, 50);
      return;
    }

    // Prevent duplicate injection
    if (document.getElementById('cookie-consent-banner')) {
      if (!bannerInjected) {
        bannerInjected = true;
        bannerJSInit();
      }
      return;
    }

    // Create a container and parse the server-generated banner markup
    var container = document.createElement('div');
    container.innerHTML = bannerHTMLContent;
    // Apply before the banner JS touches element.style, which would overwrite
    // the CSP-blocked attribute text we copy from.
    if (_cbStyleBlocked) _cbApplyInlineStyles(container);

    // Append all child elements to body
    while (container.firstChild) {
      document.body.appendChild(container.firstChild);
    }

    bannerInjected = true;

    // 4. Execute Banner Logic
    bannerJSInit();
  }

  // Watch for page builders that rebuild the DOM and remove our elements
  function watchForBannerRemoval() {
    if (typeof MutationObserver === 'undefined') return;
    var observer = new MutationObserver(function() {
      if (bannerInjected && !document.getElementById('cookie-consent-banner') && document.body) {
        // Banner was removed (likely by a page builder re-rendering the DOM)
        bannerInjected = false;
        injectBannerHTML();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    // Stop watching after 30s (page builders should be done by then)
    setTimeout(function() { observer.disconnect(); }, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      injectBannerHTML();
      watchForBannerRemoval();
    });
  } else {
    injectBannerHTML();
    watchForBannerRemoval();
  }
${a11yLoaderJs}
})();
`
    
    // Check if client has cached version (304 Not Modified)
    // This is the key: when banner updates, updatedAt changes, ETag changes, browser re-fetches automatically
    if (ifNoneMatch === finalEtag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          'ETag': finalEtag,
          'Cache-Control': planLookupFailed ? NO_STORE_CACHE_CONTROL : browserCacheControl,
          'Vary': CACHE_VARY,
          'X-Cache': 'HIT',
          ...SECURITY_HEADERS,
        },
      })
    }
    
    return new NextResponse(combinedScript, {
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        // Browser (and any customer-side CDN like Cloudflare) caches up to 1 hour;
        // Vercel-CDN-Cache-Control is consumed by Vercel's edge only (5 min,
        // purged by tag on edit) and is never forwarded downstream.
        // The cache tag lets banner writes purge all variants instantly
        // (lib/banner-cache.ts).
        'Cache-Control': planLookupFailed ? NO_STORE_CACHE_CONTROL : browserCacheControl,
        ...(planLookupFailed ? {} : { 'Vercel-CDN-Cache-Control': cdnCacheControl }),
        'Vercel-Cache-Tag': `banner-${bannerId}`,
        'Vary': CACHE_VARY,
        'ETag': finalEtag,
        'Access-Control-Allow-Origin': '*',
        'X-Cache': 'MISS',
        'X-RateLimit-Limit': '100',
        'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
        'X-RateLimit-Reset': rateLimitResult.resetTime.toString(),
        ...SECURITY_HEADERS,
      },
    })
  } catch (error) {
    console.error('Banner.js generation error:', error)
    return new NextResponse('console.error("Cookie Banner: Internal server error");', {
      status: 500,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        ...SECURITY_HEADERS,
      }
    })
  }
}
