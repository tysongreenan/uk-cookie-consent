'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Shield,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { newPricingOn } from '@/lib/plan-settings'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { Breadcrumbs } from '@/components/dashboard/breadcrumbs'
import { PageHeader } from '@/components/dashboard/page-header'
import { DownloadRecords, type DownloadAccess } from '@/components/consent-logs/download-records'
import { Skeleton } from '@/components/ui/skeleton'
import { canAccessFeatureWithFreeze } from '@/lib/plan-restrictions'
import type { PlanTier } from '@/types'

// ── Types ──────────────────────────────────────────────────────────────

interface ConsentLog {
  id: string
  consent_id: string
  decision: 'accept' | 'reject' | 'custom'
  country: string | null
  page_path: string | null
  categories: Record<string, boolean> | null
  recorded_at: string
  banner_id: string
}

interface Banner {
  id: string
  name: string
}

// ── Decision badge config ──────────────────────────────────────────────

const DECISION_BADGE: Record<string, { label: string; className: string }> = {
  accept: { label: 'Accept', className: 'bg-primary/10 text-primary' },
  reject: { label: 'Reject', className: 'bg-muted text-foreground' },
  custom: { label: 'Custom', className: 'border border-border text-muted-foreground' },
}

const FIELD_CLASS =
  'rounded-md border border-input bg-background px-3 py-2 text-sm transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const DECISION_TABS = ['all', 'accept', 'reject', 'custom'] as const

// ── Page ───────────────────────────────────────────────────────────────

export default function ConsentLogsPage() {
  const { data: session, status: sessionStatus } = useSession()

  // Data state
  const [logs, setLogs] = useState<ConsentLog[]>([])
  // null = count unavailable (count RPC failed server-side); still paginate
  const [total, setTotal] = useState<number | null>(0)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const [banners, setBanners] = useState<Banner[]>([])
  const [download, setDownload] = useState<DownloadAccess | null>(null)

  // Filters
  const [bannerId, setBannerId] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [consentIdSearch, setConsentIdSearch] = useState('')
  const [decision, setDecision] = useState<string>('all')

  // Pagination
  const [page, setPage] = useState(1)
  const limit = 50

  // Copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // ── Plan gate ──────────────────────────────────────────────────────

  const planTier = (session?.user?.planTier || 'free') as PlanTier
  // featureFreezeDate is not on the session, so we pass null here.
  // The server-side API performs the authoritative check with the DB value.
  // This client-side check is a UX gate only.
  const hasAccess = sessionStatus === 'authenticated'
    ? canAccessFeatureWithFreeze(planTier, 'hasConsentLogs', null)
    : true // Don't block while session is loading

  // ── Fetch banners ──────────────────────────────────────────────────

  useEffect(() => {
    async function loadBanners() {
      try {
        const res = await fetch('/api/banners/simple', {
          headers: { 'x-requested-with': 'dashboard' },
        })
        if (res.ok) {
          const json = await res.json()
          // /api/banners/simple returns { banners: [...] }
          const list = json.banners ?? json.data ?? json
          setBanners(Array.isArray(list) ? list : [])
        }
      } catch {
        // non-fatal
      }
    }
    if (hasAccess) loadBanners()
  }, [hasAccess])

  // ── Fetch consent logs ─────────────────────────────────────────────

  const fetchLogs = useCallback(async () => {
    if (!hasAccess) return
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (bannerId) params.set('bannerId', bannerId)
      if (dateFrom) params.set('dateFrom', dateFrom)
      if (dateTo) params.set('dateTo', dateTo)
      if (consentIdSearch) params.set('consentId', consentIdSearch)
      if (decision && decision !== 'all') params.set('decision', decision)
      params.set('page', String(page))
      params.set('limit', String(limit))

      const res = await fetch(`/api/consent-logs?${params}`, {
        headers: { 'x-requested-with': 'dashboard' },
      })

      if (res.ok) {
        const json = await res.json()
        setLogs(json.data || [])
        setTotal(typeof json.total === 'number' ? json.total : null)
        if (json.download) setDownload(json.download)
        setFetchError(false)
      } else if (res.status === 403) {
        // Plan access denied by server
        setLogs([])
        setTotal(0)
        setFetchError(false)
      } else {
        // Server failure (e.g. query timeout) must not render as the
        // "no consent logs yet" empty state — records may well exist.
        setFetchError(true)
      }
    } catch (error) {
      console.error('Failed to fetch consent logs:', error)
      setFetchError(true)
    } finally {
      setLoading(false)
    }
  }, [hasAccess, bannerId, dateFrom, dateTo, consentIdSearch, decision, page])

  useEffect(() => {
    if (sessionStatus === 'authenticated') {
      fetchLogs()
    }
  }, [fetchLogs, sessionStatus])

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1)
  }, [bannerId, dateFrom, dateTo, consentIdSearch, decision])

  // ── Copy consent ID ────────────────────────────────────────────────

  function copyConsentId(id: string) {
    navigator.clipboard.writeText(id)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  // ── Pagination helpers ─────────────────────────────────────────────

  // totalPages is null when the count is unavailable — we can still page
  // forward as long as the current page is full (there may be a next page).
  const totalPages = total === null ? null : Math.ceil(total / limit)
  const showPager = totalPages === null
    ? page > 1 || logs.length === limit
    : totalPages > 1

  function getPageNumbers(): (number | 'ellipsis')[] {
    if (totalPages === null) return []
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
    const pages: (number | 'ellipsis')[] = [1]
    if (page > 3) pages.push('ellipsis')
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
      pages.push(i)
    }
    if (page < totalPages - 2) pages.push('ellipsis')
    if (totalPages > 1) pages.push(totalPages)
    return pages
  }

  // ── Render ─────────────────────────────────────────────────────────

  // Upgrade prompt for users without access
  if (sessionStatus === 'authenticated' && !hasAccess) {
    // Someone who bought Pro for life can only add the yearly one. Everyone else can pay by the month too.
    const ownsLifetime = planTier === 'pro_lifetime' || planTier === 'pro'
    const proName = ownsLifetime ? 'yearly Pro' : 'Pro'
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
          <Breadcrumbs items={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Consent Logs' },
          ]} />
          <PageHeader
            title="Consent Logs"
            description="Individual consent records for proof-of-consent and DSAR compliance"
          />
          <Card className="shadow-sm">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Shield className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mb-2 text-xl font-medium">{newPricingOn() ? `Consent logs come with ${proName}` : 'Consent logs are on Pro Annual'}</h2>
              <p className="mb-6 max-w-md text-sm text-muted-foreground">
                {newPricingOn() ? (ownsLifetime ? 'Yearly Pro' : 'Pro') : 'Pro Annual'} keeps a record of each visitor’s consent choice, so you can show proof of consent or answer an access request.
              </p>
              <Button asChild>
                <a href={newPricingOn() ? '/upgrade?plan=pro_annual' : '/upgrade?billing=annual'}>{newPricingOn() ? `See ${proName}` : 'Upgrade to Pro Annual'}</a>
              </Button>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Breadcrumbs items={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Consent Logs' },
        ]} />

        <PageHeader
          title="Consent Logs"
          description="Individual consent records for proof-of-consent and DSAR compliance"
        />

        {/* Filters */}
        <Card className="shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-col gap-4">
              {/* Row 1: Banner selector, date range, consent ID search */}
              <div className="flex flex-wrap items-end gap-3">
                {/* Banner selector */}
                <div className="flex flex-col gap-1 min-w-[180px]">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <Filter className="h-3 w-3" />
                    Banner
                  </label>
                  <select
                    value={bannerId}
                    onChange={(e) => setBannerId(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    <option value="">All banners</option>
                    {banners.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                {/* Date from */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-muted-foreground">From</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>

                {/* Date to */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-muted-foreground">To</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>

                {/* Consent ID search */}
                <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <Search className="h-3 w-3" />
                    Consent ID
                  </label>
                  <input
                    type="text"
                    value={consentIdSearch}
                    onChange={(e) => setConsentIdSearch(e.target.value)}
                    placeholder="Search by consent ID..."
                    className={FIELD_CLASS}
                  />
                </div>
              </div>

              {/* Row 2: Decision filter tabs */}
              <div role="tablist" aria-label="Filter by decision" className="flex flex-wrap gap-2">
                {DECISION_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={decision === tab}
                    onClick={() => setDecision(tab)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                      decision === tab
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {tab === 'all' ? 'All' : DECISION_BADGE[tab]?.label || tab}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {download ? <DownloadRecords access={download} from={dateFrom} to={dateTo} banner={banners.find((b) => b.id === bannerId)} /> : null}

        {/* Data table */}
        <Card className="shadow-sm">
          <CardContent className="p-0">
            {loading ? (
              <div className="divide-y divide-border" role="status" aria-label="Loading consent logs">
                <div className="px-4 py-3"><Skeleton className="h-3 w-full max-w-md" /></div>
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-6 px-4 py-3.5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <Skeleton className="hidden h-4 w-10 sm:block" />
                    <Skeleton className="hidden h-4 w-40 md:block" />
                    <Skeleton className="ml-auto h-4 w-32" />
                  </div>
                ))}
              </div>
            ) : fetchError ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <AlertCircle className="mb-4 h-10 w-10 text-muted-foreground/60" aria-hidden="true" />
                <h3 className="text-lg font-medium">Couldn&apos;t load consent logs</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-md">
                  Something went wrong on our end — your consent records are safe. Try again in a moment.
                </p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => fetchLogs()}>
                  Retry
                </Button>
              </div>
            ) : logs.length === 0 && download && (bannerId || dateFrom || dateTo || consentIdSearch || decision !== 'all') ? (
              <div className="px-4 py-16 text-center">
                <h3 className="text-lg font-medium">No records match these filters</h3>
                <p className="mt-1 text-sm text-muted-foreground">Try other days, or another banner.</p>
              </div>
            ) : logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Shield className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-medium">No consent logs yet</h3>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  Consent records will appear here when visitors interact with your cookie banners. Each interaction is logged with a unique consent ID for proof-of-consent.
                </p>
                <Button asChild className="mt-5">
                  <a href="/dashboard">Go to your banners</a>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                      <th className="px-4 py-3">Consent ID</th>
                      <th className="px-4 py-3">Decision</th>
                      <th className="px-4 py-3">Country</th>
                      <th className="px-4 py-3">Page Path</th>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Categories</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log, i) => {
                      const badge = DECISION_BADGE[log.decision] || {
                        label: log.decision,
                        className: 'bg-muted text-foreground',
                      }

                      return (
                        <motion.tr
                          key={log.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.03 }}
                          className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/50"
                        >
                          {/* Consent ID — truncated + copy */}
                          <td className="px-4 py-3">
                            <button
                              onClick={() => copyConsentId(log.consent_id)}
                              type="button"
                              aria-label={`Copy consent ID ${log.consent_id}`}
                              className="group flex items-center gap-1.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              title={log.consent_id}
                            >
                              <span className="text-sm font-mono text-muted-foreground group-hover:text-foreground transition-colors">
                                {log.consent_id.slice(0, 8)}...
                              </span>
                              {copiedId === log.consent_id ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                              ) : (
                                <Copy className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-muted-foreground shrink-0 transition-colors" />
                              )}
                            </button>
                          </td>

                          {/* Decision badge */}
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>
                              {badge.label}
                            </span>
                          </td>

                          {/* Country */}
                          <td className="px-4 py-3">
                            <span className="text-sm text-muted-foreground">
                              {log.country || '-'}
                            </span>
                          </td>

                          {/* Page path */}
                          <td className="px-4 py-3">
                            <span className="text-sm text-muted-foreground max-w-[200px] truncate block" title={log.page_path || ''}>
                              {log.page_path || '-'}
                            </span>
                          </td>

                          {/* Timestamp */}
                          <td className="px-4 py-3">
                            <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                              {new Date(log.recorded_at).toLocaleString()}
                            </span>
                          </td>

                          {/* Categories */}
                          <td className="px-4 py-3">
                            {log.categories ? (
                              <div className="flex flex-wrap gap-1">
                                {Object.entries(log.categories).map(([cat, enabled]) => (
                                  <Badge
                                    key={cat}
                                    variant="outline"
                                    className={`font-sans text-[11px] normal-case tracking-normal ${enabled ? 'border-primary/30 text-primary' : 'text-muted-foreground line-through opacity-70'}`}
                                  >
                                    {cat}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-sm text-muted-foreground">-</span>
                            )}
                          </td>
                        </motion.tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        {showPager && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {total === null
                ? `Showing ${logs.length} records`
                : `Showing ${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total.toLocaleString()} records`}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-md p-2 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {getPageNumbers().map((num, i) =>
                num === 'ellipsis' ? (
                  <span key={`ellipsis-${i}`} className="px-2 text-muted-foreground text-sm">...</span>
                ) : (
                  <button
                    key={num}
                    onClick={() => setPage(num)}
                    className={`h-8 min-w-[32px] rounded-md text-sm font-medium tabular-nums transition-[background-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      page === num
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted text-muted-foreground'
                    }`}
                  >
                    {num}
                  </button>
                )
              )}
              <button
                onClick={() => setPage((p) => (totalPages === null ? p + 1 : Math.min(totalPages, p + 1)))}
                disabled={totalPages === null ? logs.length < limit : page === totalPages}
                className="rounded-md p-2 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
