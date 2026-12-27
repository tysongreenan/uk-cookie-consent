import type { GeoRule } from '@/types'

/** Rules come from saved JSON that nothing validates, and a broken one must not take the banner down. */
const enabledRules = (geoRules: GeoRule[] | undefined) =>
  Array.isArray(geoRules) ? geoRules.filter((rule) => rule?.enabled) : []

/** Applies the visitor's matching geo rule to the served config (mutates config). */
export function applyGeoRule(config: any, geoRules: GeoRule[] | undefined, visitorCountry: string, visitorRegion: string) {
  // Try specific match (country + region) first, then fall back to country-only match
  const enabled = enabledRules(geoRules)
  const matchedGeoRule = enabled.find((rule) => rule.country === visitorCountry && rule.region && rule.region === visitorRegion)
    || enabled.find((rule) => rule.country === visitorCountry && !rule.region)

  if (matchedGeoRule) {
    // A rule without overrides still matches: skipping it could hand Quebec the looser Canada rule.
    const overrides: Partial<GeoRule['overrides']> = matchedGeoRule.overrides || {}
    if (overrides.showRejectButton !== undefined) {
      config.behavior.showRejectButton = overrides.showRejectButton
    }
    if (overrides.dismissOnScroll !== undefined) {
      config.behavior.dismissOnScroll = overrides.dismissOnScroll
    }
    if (overrides.language) {
      // Don't overwrite config.language: it says which language the owner's custom text is in.
      // Overwriting it served English custom copy as the "French" banner in Quebec.
      config._geoLanguage = overrides.language
    }
    if (overrides.requiresOptIn) {
      // Strict opt-in: force reject button, disable scroll dismiss, hide close button
      config.behavior.showRejectButton = true
      config.behavior.dismissOnScroll = false
      config._geoRequiresOptIn = true
    } else if (overrides.impliedConsent && visitorRegion) {
      // Region required: an unresolved region (VPN/mobile ranges) could be Quebec, so stay denied
      config._geoImpliedConsent = true
    }
  }
}

/**
 * The location headers that can change what applyGeoRule does with these rules. banner.js names them
 * in Vary, so the CDN keeps a separate copy per country or region only when a rule needs it.
 * Keep in step with applyGeoRule: a missing header here shows visitors another province's banner.
 */
export function geoVaryHeaders(geoRules: GeoRule[] | undefined): string[] {
  const enabled = enabledRules(geoRules)
  if (enabled.length === 0) return []
  // Implied consent also looks at the region: it is only granted when the region is known.
  const needsRegion = enabled.some((rule) => rule.region || rule.overrides?.impliedConsent)
  return needsRegion ? ['x-vercel-ip-country', 'x-vercel-ip-country-region'] : ['x-vercel-ip-country']
}
