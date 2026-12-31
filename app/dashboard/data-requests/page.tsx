'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
          description="When a visitor asks what you hold about them, log it here and answer within 30 days. A saved cookie choice can only be found by its consent ID, because we don't save a name, email or IP address with it."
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
                  Add one when a visitor asks what you hold about them. You get a deadline and a report to send them.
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
                      <th className="px-4 py-3">Asked by</th>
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
                      const isTerminal = ['completed', 'partially_refused', 'refused'].includes(req.status)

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

        <CreateRequestDialog
          open={showCreateModal}
          onOpenChange={setShowCreateModal}
          onCreated={() => {
            setShowCreateModal(false)
            fetchRequests()
          }}
        />
      </div>
    </DashboardLayout>
  )
}

// ── New request ───────────────────────────────────────────────────────

function CreateRequestDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl bg-card sm:rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="font-medium">New data access request</DialogTitle>
          <DialogDescription>Who asked, and where to send the answer. You have 30 days.</DialogDescription>
        </DialogHeader>
        <CreateRequestForm onCancel={() => onOpenChange(false)} onCreated={onCreated} />
      </DialogContent>
    </Dialog>
  )
}

function CreateRequestForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: () => void }) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const name = String(form.get('name')).trim()
    const email = String(form.get('email')).trim()
    setSubmitting(true)
    setError('')

    try {
      const res = await fetch('/api/data-access-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-requested-with': 'dashboard' },
        body: JSON.stringify({
          subjectIdentifierType: name ? 'name' : 'email',
          subjectIdentifierValue: name || email,
          subjectEmail: email,
          reportFormat: 'pdf',
        }),
      })
      if (res.ok) return onCreated()
      setError((await res.json()).error || 'The request could not be added. Please try again.')
    } catch {
      setError('Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleCreate} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="requester-email">Email</Label>
        <Input id="requester-email" name="email" type="email" required maxLength={254} autoComplete="off" className="text-base sm:text-sm" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="requester-name">
          Name <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input id="requester-name" name="name" maxLength={200} autoComplete="off" className="text-base sm:text-sm" />
      </div>

      <p role="alert" className="text-sm text-destructive empty:hidden">{error}</p>

      <div className="flex gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">Cancel</Button>
        <Button type="submit" disabled={submitting} className="flex-1">{submitting ? 'Adding...' : 'Add request'}</Button>
      </div>
    </form>
  )
}
