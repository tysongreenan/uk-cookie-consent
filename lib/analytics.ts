'use client'

import type { PostHog } from 'posthog-js'
import { readSiteConsent } from '@/lib/site-consent'
import {
  isAnonymousDistinctId,
  POSTHOG_DISTINCT_COOKIE,
  POSTHOG_SESSION_COOKIE,
} from '@/lib/posthog-identity'

/**
 * Consent-aware client analytics helpers.
 * PostHog is not downloaded or contacted until the visitor accepts analytics.
 */

let client: PostHog | null = null
let loading = false
/** Calls made between the yes and the download finishing. Never filled without a yes. */
let waiting: Array<(posthog: PostHog) => void> = []

function allowed(): boolean {
  return !!process.env.NEXT_PUBLIC_POSTHOG_KEY && !!readSiteConsent()?.analytics
}

function run(task: (posthog: PostHog) => void, posthog: PostHog): void {
  try {
    task(posthog)
  } catch (error) {
    console.error('PostHog call failed:', error)
  }
}

function whenReady(task: (posthog: PostHog) => void): void {
  if (!allowed()) return
  if (client) return run(task, client)
  waiting.push(task)
  startPostHog()
}

/** Downloads and starts PostHog, or turns it back on. Does nothing without a yes. */
export function startPostHog(): void {
  if (typeof window === 'undefined' || !allowed()) return
  // A page opened from a reset link keeps the full link in the browser's own load timing until the next load. PostHog reads
  // that for recordings and page speed, so it doesn't start here. After a refresh the address is clean and it does.
  if (window.__resetLink !== undefined) {
    waiting = []
    return
  }
  if (client) {
    if (!client.has_opted_in_capturing()) turnOn(client)
    return
  }
  if (loading) return
  loading = true
  import('posthog-js')
    .then(({ default: posthog }) => {
      loading = false
      // The answer can change while it downloads.
      if (!allowed()) {
        waiting = []
        return
      }
      posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
        capture_pageview: false,
        capture_pageleave: true,
        capture_heatmaps: true,
        capture_dead_clicks: true,
        persistence: 'localStorage+cookie',
      })
      if (process.env.NODE_ENV === 'development') posthog.debug()
      client = posthog
      turnOn(posthog)
      posthog.capture('$pageview', { $current_url: window.location.href })
      waiting.splice(0).forEach((task) => run(task, posthog))
    })
    .catch((error) => {
      loading = false
      waiting = []
      console.error('PostHog failed to load:', error)
    })
}

function turnOn(posthog: PostHog): void {
  posthog.opt_in_capturing()
  posthog.set_config({ persistence: 'localStorage+cookie' })
}

/** The visitor took the yes back. */
export function stopPostHog(): void {
  waiting = []
  if (!client) return
  try {
    client.opt_out_capturing()
    client.set_config({ persistence: 'memory' })
  } catch (error) {
    console.error('PostHog opt-out failed:', error)
  }
}

export function capturePageview(url: string): void {
  // Not queued: the first page view is sent when PostHog starts.
  if (client && allowed()) run((posthog) => posthog.capture('$pageview', { $current_url: url }), client)
}

export function captureEvent(
  event: string,
  properties?: Record<string, unknown>,
  options?: { sendInstantly?: boolean }
): void {
  whenReady((posthog) => {
    // Skip the 3s batch so signup_started is in flight before the Google redirect.
    posthog.capture(
      event,
      properties,
      options?.sendInstantly ? { send_instantly: true } : undefined
    )
  })
}

/** Drop the identified browser id on sign-out so the next person starts anonymous. */
export function resetPostHogIdentity(): void {
  if (typeof document !== 'undefined') {
    writeIdentityCookie(POSTHOG_DISTINCT_COOKIE, undefined)
    writeIdentityCookie(POSTHOG_SESSION_COOKIE, undefined)
  }
  whenReady((posthog) => {
    posthog.reset()
    // reset() clears PostHog's own consent flag.
    turnOn(posthog)
  })
}

/** False until PostHog is loaded, so callers that care can try again. */
export function identifyUser(
  userId: string,
  traits?: Record<string, unknown>
): boolean {
  if (!client || !allowed() || !userId) return false
  try {
    const current = client.get_distinct_id?.()
    // A leftover database id belongs to whoever was logged in before. Reset
    // so identify() merges this browser's anonymous id, not that other person.
    if (current && current !== userId && !isAnonymousDistinctId(current)) {
      client.reset()
      turnOn(client)
    }
    client.identify(userId, traits)
    return true
  } catch (error) {
    console.error('PostHog identify failed:', error)
    return false
  }
}

export function captureException(
  error: unknown,
  properties?: Record<string, unknown>
): void {
  const err = error instanceof Error ? error : new Error(String(error))
  whenReady((posthog) => {
    if (typeof (posthog as any).captureException === 'function') {
      ;(posthog as any).captureException(err, properties)
    } else {
      posthog.capture('$exception', {
        $exception_message: err.message,
        $exception_type: err.name,
        $exception_stack_trace_raw: err.stack,
        ...properties,
      })
    }
  })
}

function writeIdentityCookie(name: string, value: string | undefined): void {
  if (!value) {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`
    return
  }
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=600; SameSite=Lax`
}

/**
 * Remember the current anonymous id for the next server callback (OAuth / NextAuth),
 * which cannot attach X-POSTHOG-* headers. Only after analytics consent — a
 * memory-only id from an opted-out browser must not become a person.
 * Call this before posthog.identify, while the id is still the anonymous one.
 */
export function stashPostHogIdentity(): void {
  if (typeof document === 'undefined') return
  if (!client || !allowed()) {
    writeIdentityCookie(POSTHOG_DISTINCT_COOKIE, undefined)
    writeIdentityCookie(POSTHOG_SESSION_COOKIE, undefined)
    return
  }
  try {
    writeIdentityCookie(POSTHOG_DISTINCT_COOKIE, client.get_distinct_id?.())
    writeIdentityCookie(POSTHOG_SESSION_COOKIE, client.get_session_id?.())
  } catch {
    writeIdentityCookie(POSTHOG_DISTINCT_COOKIE, undefined)
    writeIdentityCookie(POSTHOG_SESSION_COOKIE, undefined)
  }
}

/** Headers so server-side captures can merge this browser. Empty until analytics opt-in. */
export function getPostHogRequestHeaders(): Record<string, string> {
  if (!client || !allowed()) return {}
  try {
    const distinctId = client.get_distinct_id?.()
    const sessionId = client.get_session_id?.()
    const headers: Record<string, string> = {}
    if (distinctId) headers['X-POSTHOG-DISTINCT-ID'] = distinctId
    if (sessionId) headers['X-POSTHOG-SESSION-ID'] = sessionId
    return headers
  } catch {
    return {}
  }
}

/**
 * Format a stored 'YYYY-MM-DD' (UTC) date. Formatting in UTC keeps the day the
 * same for viewers west of UTC, where local formatting shows the day before.
 */
export function formatStatDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
): string {
  const d = new Date(date)
  if (isNaN(d.getTime())) return String(date)
  return d.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
}

/** Country code from the visitor's IP -> readable name; 'unknown' -> 'Unknown'. */
export function countryLabel(code: string): string {
  if (!code || code.toLowerCase() === 'unknown') return 'Unknown'
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code
  } catch {
    return code
  }
}
