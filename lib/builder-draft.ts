import type { BannerConfig } from '@/types'
import { noteBannerMade } from './first-banner-install'

export const PENDING_BANNER_CONFIG_KEY = 'pendingBannerConfig'

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    const storage = window.localStorage
    storage.getItem(PENDING_BANNER_CONFIG_KEY)
    return storage
  } catch {
    return null
  }
}

export function readPendingBannerConfig(): BannerConfig | null {
  const storage = getLocalStorage()
  const raw = storage?.getItem(PENDING_BANNER_CONFIG_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return parsed as BannerConfig
  } catch {
    return null
  }
}

export function writePendingBannerConfig(config: BannerConfig): void {
  const storage = getLocalStorage()
  if (!storage) return
  try {
    storage.setItem(PENDING_BANNER_CONFIG_KEY, JSON.stringify(config))
  } catch {
    // Private mode / quota
  }
}

export function clearPendingBannerConfig(): void {
  const storage = getLocalStorage()
  if (!storage) return
  storage.removeItem(PENDING_BANNER_CONFIG_KEY)
}

/**
 * After signup: save the design made in the public builder, and say where to go next.
 * The design stays in the browser until the server has it. The dashboard builder opens
 * a kept one by itself, so a refused save (plan limit, no connection) never loses it.
 */
export async function savePendingBanner(
  fetchImpl: typeof fetch = fetch,
  userId?: string | null,
): Promise<string> {
  const config = readPendingBannerConfig()
  if (!config) {
    clearPendingBannerConfig()
    return '/dashboard/builder'
  }
  try {
    const response = await fetchImpl('/api/banners/simple', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: config.name || 'My Cookie Banner', config }),
    })
    const saved = response.ok ? await response.json() : null
    if (!saved?.bannerId) return '/dashboard/builder'
    clearPendingBannerConfig()
    noteBannerMade(userId, saved.bannerId, saved.isFirstBanner)
    return `/dashboard/builder?id=${encodeURIComponent(saved.bannerId)}`
  } catch {
    return '/dashboard/builder'
  }
}

export function postPayBuilderHref(options: {
  existingBannerId?: string | null
  siteUrl?: string | null
}): string {
  if (options.existingBannerId) {
    return `/dashboard/builder?id=${encodeURIComponent(options.existingBannerId)}&tab=code&from=upgrade`
  }
  const params = new URLSearchParams({ from: 'upgrade' })
  if (options.siteUrl) params.set('url', options.siteUrl)
  return `/dashboard/builder?${params.toString()}`
}
