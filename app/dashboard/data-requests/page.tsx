'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  FileSearch,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Loader2,
  ChevronRight,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { Breadcrumbs } from '@/components/dashboard/breadcrumbs'
import { PageHeader } from '@/components/dashboard/page-header'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { DataAccessRequest, DSARStatus } from '@/types'

const STATUS_CONFIG: Record<DSARStatus, { label: string; color: string; icon: typeof Clock }> = {
  pending: { label: 'Pending', color: 'bg-muted text-muted-foreground', icon: Clock },
  identity_verified: { label: 'Verified', color: 'bg-primary/10 text-primary', icon: CheckCircle },
  processing: { label: 'Processing', color: 'bg-primary/10 text-primary', icon: Loader2 },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300', icon: CheckCircle },
  partially_refused: { label: 'Partial', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300', icon: AlertTriangle },
  refused: { label: 'Refused', color: 'bg-destructive/10 text-destructive', icon: XCircle },
  failed: { label: 'Failed', color: 'bg-destructive/10 text-destructive', icon: XCircle },
}

function getDeadlineInfo(deadlineAt: string): { label: string; color: string; daysLeft: number } {
  const now = new Date()
  const deadline = new Date(deadlineAt)
  const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

  if (daysLeft < 0) return { label: `${Math.abs(daysLeft)}d overdue`, color: 'text-destructive font-medium', daysLeft }
  if (daysLeft <= 7) return { label: `${daysLeft}d left`, color: 'text-destructive', daysLeft }
  if (daysLeft <= 15) return { label: `${daysLeft}d left`, color: 'text-amber-600 dark:text-amber-400', daysLeft }
  return { label: `${daysLeft}d left`, color: 'text-muted-foreground', daysLeft }
}

export default function DataRequestsPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [requests, setRequests] = useState<DataAccessRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [showCreateModal, setShowCreateModal] = useState(false)

  const fetchRequests = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.set('status', statusFilter)
      const res = await fetch(`/api/data-access-requests?${params}`, {
        headers: { 'x-requested-with': 'dashboard' },
      })
      if (res.ok) {
        const json = await res.json()
        setRequests(json.data || [])
      }
    } catch (error) {
      console.error('Failed to fetch requests:', error)
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Breadcrumbs items={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Data Requests' },
        ]} />

        <PageHeader
          title="Data Access Requests"
          description="Manage data subject access requests (Law 25 / GDPR compliance)"
          actions={
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              New Request
            </Button>
          }
        />

        {/* Status filter */}
        <div role="tablist" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {['', 'pending', 'identity_verified', 'processing', 'completed', 'partially_refused', 'refused', 'failed'].map((status) => (
            <button
              key={status || 'all'}
              type="button"
              role="tab"
              aria-selected={statusFilter === status}
              onClick={() => setStatusFilter(status)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                statusFilter === status
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {status ? STATUS_CONFIG[status as DSARStatus]?.label || status : 'All'}
            </button>
          ))}
        </div>

        {/* Requests table */}
        <Card className="shadow-sm">
          <CardContent className="p-0">
            {loading ? (
              <div className="divide-y divide-border" role="status" aria-label="Loading data requests">
                <div className="px-4 py-3"><Skeleton className="h-3 w-full max-w-md" /></div>
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-6 px-4 py-4">
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-40" />
                    </div>
                    <Skeleton className="h-5 w-20 rounded-full" />
                    <Skeleton className="ml-auto h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : requests.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <FileSearch className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-medium">No data requests yet</h3>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  When someone requests access to their personal data, create a request here to track the 30-day deadline and generate their report.
                </p>
                <Button className="mt-5" onClick={() => setShowCreateModal(true)}>
                  <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                  New Request
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Deadline</th>
                      <th className="px-4 py-3">Format</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((req, i) => {
                      const statusCfg = STATUS_CONFIG[req.status as DSARStatus]
                      const deadline = getDeadlineInfo(req.deadlineAt)
                      const isTerminal = ['completed', 'partially_refused', 'refused', 'failed'].includes(req.status)

                      return (
                        <motion.tr
                          key={req.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.05 }}
                          className="cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                          tabIndex={0}
                          onClick={() => router.push(`/dashboard/data-requests/${req.id}`)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') router.push(`/dashboard/data-requests/${req.id}`)
                          }}
                        >
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium">{req.subjectIdentifierValue}</span>
                            {req.subjectEmail && (
                              <span className="text-xs text-muted-foreground block">{req.subjectEmail}</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline" className="font-sans text-xs capitalize tracking-normal">{req.subjectIdentifierType}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusCfg?.color || ''}`}>
                              {statusCfg?.label || req.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {!isTerminal ? (
                              <span className={`text-sm font-medium tabular-nums ${deadline.color}`}>{deadline.label}</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-xs uppercase text-muted-foreground">{req.reportFormat}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm tabular-nums text-muted-foreground">
                              {new Date(req.createdAt).toLocaleDateString()}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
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

        {/* Create Modal */}
        {showCreateModal && (
          <CreateRequestModal
            onClose={() => setShowCreateModal(false)}
            onCreated={() => {
              setShowCreateModal(false)
              fetchRequests()
            }}
          />
        )}
      </div>
    </DashboardLayout>
  )
}

// ── Create Request Modal (DSAR response workflow) ─────────────────────

function CreateRequestModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [identifierType, setIdentifierType] = useState<'name' | 'email' | 'ip'>('name')
  const [identifierValue, setIdentifierValue] = useState('')
  const [subjectEmail, setSubjectEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!identifierValue.trim()) return
    if (!subjectEmail.trim()) {
      setError('Email is required to send the response')
      return
    }
    setSubmitting(true)
    setError('')

    try {
      const res = await fetch('/api/data-access-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-requested-with': 'dashboard' },
        body: JSON.stringify({
          subjectIdentifierType: identifierType,
          subjectIdentifierValue: identifierValue.trim(),
          subjectEmail: subjectEmail.trim(),
          reportFormat: 'pdf',
        }),
      })

      if (!res.ok) {
        const json = await res.json()
        setError(json.error || 'Failed to create request')
        return
      }

      onCreated()
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-dsar-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <h2 id="create-dsar-title" className="mb-1 text-lg font-medium">New Data Access Request</h2>
        <p className="text-sm text-muted-foreground mb-5">
          Log a data access request and generate a compliance response. Under Law 25, you have <strong>30 days</strong> to respond.
        </p>

        {/* Info box */}
        <div className="mb-5 rounded-lg border border-border bg-muted/50 p-3">
          <p className="text-xs text-foreground">
            <strong>Note:</strong> Our cookie banner collects only aggregate, anonymized data (total accept/reject counts). No personal information such as IP addresses, names, or emails is stored. The generated response will confirm this to the requester.
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          {/* Requester identification */}
          <div>
            <label className="text-sm font-medium block mb-1">How did they identify themselves?</label>
            <div className="flex gap-2">
              {(['name', 'email', 'ip'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setIdentifierType(type)}
                  aria-pressed={identifierType === type}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    identifierType === type
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {type === 'name' ? 'Name' : type === 'email' ? 'Email' : 'IP Address'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium block mb-1">
              {identifierType === 'name' ? "Requester's Name" : identifierType === 'email' ? "Requester's Email" : 'IP Address'}
            </label>
            <input
              type={identifierType === 'email' ? 'email' : 'text'}
              value={identifierValue}
              onChange={(e) => setIdentifierValue(e.target.value)}
              placeholder={
                identifierType === 'name' ? 'Jean Tremblay'
                : identifierType === 'email' ? 'jean@example.com'
                : '192.168.1.1'
              }
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              required
            />
          </div>

          <div>
            <label className="text-sm font-medium block mb-1">
              Response Email <span className="text-muted-foreground font-normal">(where to send the response)</span>
            </label>
            <input
              type="email"
              value={subjectEmail}
              onChange={(e) => setSubjectEmail(e.target.value)}
              placeholder="jean@example.com"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              required
            />
            {identifierType === 'email' && identifierValue && !subjectEmail && (
              <button
                type="button"
                onClick={() => setSubjectEmail(identifierValue)}
                className="mt-1 rounded-sm text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Use same as above
              </button>
            )}
          </div>

          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || !identifierValue.trim() || !subjectEmail.trim()}
              className="flex-1"
            >
              {submitting ? 'Creating...' : 'Create & Track Deadline'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
