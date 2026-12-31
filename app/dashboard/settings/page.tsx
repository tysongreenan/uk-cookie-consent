'use client'

import { useSession, signOut } from 'next-auth/react'
import { useState, useEffect } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { User, Mail, Trash2, AlertTriangle, CreditCard, ExternalLink, Crown, FileText, Download, Key, Copy, Check } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MonthlyReportSetting } from '@/components/usage/monthly-report-setting'
import { isBusiness, newPricingOn } from '@/lib/plan-settings'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { PageHeader } from '@/components/dashboard/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'react-hot-toast'
import { maskDeveloperKeyPrefix } from '@/lib/developer-key-mask'
import { resetPostHogIdentity } from '@/lib/analytics'

/** What goes with the account. Shown on the page and again in the last question. */
const DELETED_WITH_ACCOUNT = [
  'Your cookie banners, which stop showing on your websites',
  'Your banner stats and secret keys',
  'Your own workspace, if you have one, and your login',
]
const PLAN_ENDS_WITH_ACCOUNT = newPricingOn()
  ? "If you pay for a plan, it's cancelled right away and the rest of the year or month isn't refunded. If you started a yearly plan in the last 30 days, email support@cookie-banner.ca for a refund first."
  : "If you pay for a yearly plan, it's cancelled right away and the rest of the year isn't refunded. If you paid in the last 30 days, email support@cookie-banner.ca for a refund first."

type DeveloperKey = {
  id: string
  name: string
  prefix: string
  last_used_at: string | null
  expires_at: string | null
  revoked_at: string | null
  created_at: string
}

export default function SettingsPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [isLoadingPortal, setIsLoadingPortal] = useState(false)
  const [invoices, setInvoices] = useState<Array<{
    id: string
    number: string | null
    amount: number
    currency: string
    status: string | null
    created: number
    pdf: string | null
    hosted_url: string | null
  }>>([])
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(true)
  const [invoiceError, setInvoiceError] = useState(false)
  const [devKeys, setDevKeys] = useState<DeveloperKey[]>([])
  const [isLoadingDevKeys, setIsLoadingDevKeys] = useState(false)
  const [isCreatingDevKey, setIsCreatingDevKey] = useState(false)
  const [newDevKey, setNewDevKey] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState(false)

  const planTier = session?.user?.planTier || 'free'
  const userId = session?.user?.id

  const loadDevKeys = () => {
    setIsLoadingDevKeys(true)
    fetch('/api/developer/api-keys')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch keys')
        return res.json()
      })
      .then((data) => setDevKeys(data.keys || []))
      .catch(() => toast.error('Failed to load secret keys'))
      .finally(() => setIsLoadingDevKeys(false))
  }

  useEffect(() => {
    // With the new pricing on, receipts are on the billing page.
    if (userId && !newPricingOn()) {
      setIsLoadingInvoices(true)
      setInvoiceError(false)
      fetch('/api/stripe/invoices')
        .then((res) => {
          if (!res.ok) throw new Error('Failed to fetch invoices')
          return res.json()
        })
        .then((data) => setInvoices(data.invoices || []))
        .catch(() => setInvoiceError(true))
        .finally(() => setIsLoadingInvoices(false))
    }
  }, [userId])

  // Billing was a card on this page. Old links to it, in emails too, go to its own page.
  useEffect(() => {
    if (newPricingOn()) {
      const moved = () => { if (window.location.hash === '#billing') router.replace('/dashboard/billing') }
      moved()
      window.addEventListener('hashchange', moved)
      return () => window.removeEventListener('hashchange', moved)
    }
    if (userId && window.location.hash === '#billing') {
      document.getElementById('billing')?.scrollIntoView()
    }
  }, [userId, router])

  useEffect(() => {
    if (session?.user?.id) {
      loadDevKeys()
    }
  }, [session?.user?.id])

  const handleManageBilling = async () => {
    setIsLoadingPortal(true)
    try {
      const response = await fetch('/api/stripe/portal', { method: 'POST' })
      const data = await response.json()
      if (response.ok && data.url) {
        window.location.href = data.url
      } else {
        toast.error(data.error || 'Failed to open billing portal')
      }
    } catch (error) {
      toast.error('Failed to open billing portal')
    } finally {
      setIsLoadingPortal(false)
    }
  }

  const handleCreateDevKey = async () => {
    setIsCreatingDevKey(true)
    setNewDevKey(null)
    try {
      const res = await fetch('/api/developer/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Secret key' }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.message || data.error || 'Failed to create key')
        return
      }
      setNewDevKey(data.key)
      toast.success('Secret key created')
      loadDevKeys()
    } catch {
      toast.error('Failed to create secret key')
    } finally {
      setIsCreatingDevKey(false)
    }
  }

  const handleRevokeDevKey = async (id: string) => {
    try {
      const res = await fetch('/api/developer/api-keys', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) {
        toast.error('Failed to revoke key')
        return
      }
      toast.success('Secret key revoked')
      loadDevKeys()
    } catch {
      toast.error('Failed to revoke key')
    }
  }

  const handleCopyDevKey = async () => {
    if (!newDevKey) return
    await navigator.clipboard.writeText(newDevKey)
    setCopiedKey(true)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopiedKey(false), 2000)
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE') {
      toast.error('Please type "DELETE" to confirm')
      return
    }

    setIsDeleting(true)
    try {
      const response = await fetch('/api/user/delete', {
        method: 'DELETE',
      })

      const data = await response.json()

      if (response.ok) {
        toast.success('Account deleted successfully')
        resetPostHogIdentity()
        signOut({ callbackUrl: '/' })
      } else {
        // These messages say what to do next, so leave time to read them.
        toast.error(data.error || 'Failed to delete account', { duration: 20_000 })
      }
    } catch (error) {
      console.error('Error deleting account:', error)
      toast.error(
        "We didn't hear back, so we can't tell if your account was deleted. Please try again, or email support@cookie-banner.ca.",
        { duration: 10_000 },
      )
    } finally {
      setIsDeleting(false)
    }
  }

  if (!session) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 lg:p-8" role="status" aria-label="Loading settings">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Account Settings" description={newPricingOn() ? 'Your account and secret keys.' : 'Your account, billing and secret keys.'} />

        <div className="space-y-6">
          {/* Account Information */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center text-lg">
                <User className="mr-2 h-5 w-5" />
                Account Information
              </CardTitle>
              <CardDescription>
                Your account details and information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button variant="outline" asChild>
                <Link href={newPricingOn() ? '/dashboard/billing' : '#billing'}>
                  <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                  Billing & receipts
                </Link>
              </Button>
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={session.user?.name || ''}
                  disabled
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  value={session.user?.email || ''}
                  disabled
                  className="mt-1"
                />
              </div>
            </CardContent>
          </Card>

          {/* Plan & Billing. With the new pricing on it has a page of its own. */}
          {newPricingOn() ? null : <Card id="billing" className="scroll-mt-6 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center text-lg">
                <CreditCard className="mr-2 h-5 w-5" />
                Billing & receipts
              </CardTitle>
              <CardDescription>
                Download paid invoices for your records and manage your plan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 rounded-lg border bg-muted/30">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-lg capitalize">{planTier} Plan</span>
                    {planTier !== 'free' && <Crown className="h-4 w-4 text-primary" />}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {planTier === 'free'
                      ? '1 banner, 6 layouts, powered-by branding'
                      : 'Unlimited banners, 13 layouts, no branding, GA4 analytics'}
                  </p>
                </div>
                {planTier === 'free' && (
                  <Button asChild>
                    <Link href="/upgrade">Upgrade to Pro</Link>
                  </Button>
                )}
              </div>

              {(planTier !== 'free' || invoices.length > 0) && (
                <Button
                  variant="outline"
                  onClick={handleManageBilling}
                  disabled={isLoadingPortal}
                >
                  {isLoadingPortal ? (
                    'Opening...'
                  ) : (
                    <>
                      Open billing portal
                      <ExternalLink className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              )}

              {/* Invoices */}
              <div className="pt-2" aria-live="polite" aria-busy={isLoadingInvoices}>
                <h4 className="font-medium text-sm flex items-center gap-2 mb-3">
                  <FileText className="h-4 w-4" />
                  Invoices & Receipts
                </h4>
                {isLoadingInvoices ? (
                  <div className="text-sm text-muted-foreground">Loading invoices...</div>
                ) : invoiceError ? (
                  <div className="text-sm text-destructive">We couldn&apos;t load your invoices. Refresh the page to try again{planTier !== 'free' ? ', or open the billing portal above.' : '.'}</div>
                ) : invoices.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No paid invoices were found for this account. If you purchased using a different account, sign in with that email to find your receipt.</div>
                ) : (
                  <div className="space-y-2">
                    {invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-3 rounded-lg border bg-muted/20"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium break-all">
                              {inv.number || 'Invoice'}
                            </span>
                            <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                              inv.status === 'paid'
                                ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                            }`}>
                              {inv.status || 'pending'}
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {new Date(inv.created * 1000).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                            })}
                            {' · '}
                            {new Intl.NumberFormat('en-US', {
                              style: 'currency',
                              currency: inv.currency,
                            }).format(inv.amount / 100)}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {inv.hosted_url && (
                            <Button variant="ghost" size="sm" asChild>
                              <a href={inv.hosted_url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                                View invoice
                                <span className="sr-only"> {inv.number || ''} (opens in a new tab)</span>
                              </a>
                            </Button>
                          )}
                          {inv.pdf && (
                            <Button variant="outline" size="sm" asChild>
                              <a href={inv.pdf} target="_blank" rel="noopener noreferrer">
                                <Download className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                                Download PDF
                                <span className="sr-only"> {inv.number || 'invoice'} (opens in a new tab)</span>
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>}

          {newPricingOn() && isBusiness(planTier) ? <MonthlyReportSetting /> : null}

          {/* Secret keys */}
          <Card id="developer" className="scroll-mt-24 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center text-lg">
                <Key className="mr-2 h-5 w-5" />
                Secret keys
              </CardTitle>
              <CardDescription>
                Keys that let your own tools use the Cookie Banner API as you. They stay on this account until you revoke them. You see the full key once, when you create it. After that only a short part of it shows.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {newDevKey && (
                <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-4">
                  <p className="text-sm font-medium flex items-center gap-2">
                    <Key className="h-4 w-4" />
                    Your secret key — copy it now. It won&apos;t be shown again.
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 min-w-0 text-xs break-all rounded-md border border-border bg-background px-3 py-2.5 font-mono">
                      {newDevKey}
                    </code>
                    <Button type="button" size="sm" variant="outline" onClick={handleCopyDevKey} className="h-10" aria-label="Copy secret key">
                      {copiedKey ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      <span className="sr-only">Copy secret key</span>
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-medium">On this account</h4>
                <Button
                  size="sm"
                  onClick={handleCreateDevKey}
                  disabled={isCreatingDevKey}
                >
                  {isCreatingDevKey ? 'Creating…' : 'Create secret key'}
                </Button>
              </div>

              {isLoadingDevKeys ? (
                <p className="text-sm text-muted-foreground">Loading keys…</p>
              ) : devKeys.filter((k) => !k.revoked_at).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No secret keys yet. Keys you create show up here and stay until you revoke them.
                </p>
              ) : (
                <ul className="space-y-2">
                  {devKeys
                    .filter((k) => !k.revoked_at)
                    .map((k) => (
                      <li
                        key={k.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground">Secret key</p>
                          <code className="text-sm font-mono tracking-wide">
                            {maskDeveloperKeyPrefix(k.prefix)}
                          </code>
                          <p className="text-xs text-muted-foreground mt-1 truncate">
                            {k.name}
                            {' · '}
                            {new Date(k.created_at).toLocaleDateString()}
                            {k.last_used_at
                              ? ` · last used ${new Date(k.last_used_at).toLocaleDateString()}`
                              : ' · never used'}
                          </p>
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                            >
                              Revoke
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Revoke this secret key?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Anything using {maskDeveloperKeyPrefix(k.prefix)} will stop working. This cannot be undone. Create a new key if you still need access.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleRevokeDevKey(k.id)}>
                                Revoke
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </li>
                    ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Sign Out */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center text-lg">
                <Mail className="mr-2 h-5 w-5" />
                Session Management
              </CardTitle>
              <CardDescription>
                Manage your current session
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={() => { resetPostHogIdentity(); signOut() }}>
                Sign Out
              </Button>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="border-destructive/30 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center text-lg text-destructive">
                <AlertTriangle className="mr-2 h-5 w-5" />
                Danger Zone
              </CardTitle>
              <CardDescription>
                Irreversible and destructive actions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <h4 className="mb-2 font-medium text-foreground">Delete Account</h4>
                <p className="mb-4 text-sm text-muted-foreground">
                  Once you delete your account, there is no going back. This will permanently delete:
                </p>
                <ul className="mb-4 list-outside list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {DELETED_WITH_ACCOUNT.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="mb-4 text-sm text-muted-foreground">{PLAN_ENDS_WITH_ACCOUNT}</p>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="delete-confirm">
                      Type "DELETE" to confirm:
                    </Label>
                    <Input
                      id="delete-confirm"
                      value={deleteConfirm}
                      onChange={(e) => setDeleteConfirm(e.target.value)}
                      placeholder="DELETE"
                      className="mt-1"
                    />
                  </div>
                  
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        disabled={deleteConfirm !== 'DELETE' || isDeleting}
                        className="w-full sm:w-auto"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        {isDeleting ? 'Deleting...' : 'Delete Account'}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader className="text-left">
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This can&apos;t be undone. You will lose:
                          <br /><br />
                          {DELETED_WITH_ACCOUNT.map((item) => (
                            <span key={item} className="block">• {item}</span>
                          ))}
                          <br />
                          {PLAN_ENDS_WITH_ACCOUNT}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="gap-3 sm:gap-0">
                        <AlertDialogCancel className={buttonVariants({ variant: 'outline' })}>
                          Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDeleteAccount}
                          disabled={isDeleting}
                          className={buttonVariants({ variant: 'destructive' })}
                        >
                          {isDeleting ? 'Deleting...' : 'Yes, delete my account'}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
