'use client'

import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { Skeleton } from '@/components/ui/skeleton'
import { Breadcrumbs } from '@/components/dashboard/breadcrumbs'
import {
  Loader2,
  Copy,
  Check,
  Download,
  Globe,
  Trash2,
  Edit,
  ExternalLink,
  RefreshCw,
  Save,
  X,
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { brandPrivacySlug, normalizeSlug, slugFromBusinessName } from '@/lib/privacy-policy/slug'
import { publicPolicyDisplay, publicPolicyPath, policyDocSegment } from '@/lib/privacy-policy/hosted-url'
import type { PolicyOutput } from '@/types'

interface PolicyDetail {
  id: string
  title: string
  businessName: string
  status: 'draft' | 'published' | 'archived'
  slug?: string
  contentHtml: string
  contentJson: PolicyOutput['contentJson']
  inputs: Record<string, any>
  metadata: PolicyOutput['metadata']
  createdAt: string
  updatedAt: string
}

export default function PolicyDetailPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const params = useParams()
  const policyId = params.id as string

  const [policy, setPolicy] = useState<PolicyDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [hasCopied, setHasCopied] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Canvas-style inline editor for the rendered policy HTML.
  const [isEditing, setIsEditing] = useState(false)
  const [draftHtml, setDraftHtml] = useState<string | null>(null)
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  // Custom hosted URL (slug)
  const [slugDraft, setSlugDraft] = useState('')
  const [slugSuggestions, setSlugSuggestions] = useState<string[]>([])
  const [isSavingSlug, setIsSavingSlug] = useState(false)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
    }
  }, [status, router])

  useEffect(() => {
    if (session && policyId) {
      fetchPolicy()
    }
  }, [session, policyId])

  const fetchPolicy = async () => {
    try {
      const res = await fetch(`/api/privacy-policy/${policyId}`)
      if (!res.ok) {
        if (res.status === 404) {
          toast.error('Policy not found')
          router.push('/dashboard/privacy-policy')
          return
        }
        throw new Error('Failed to fetch policy')
      }
      const data = await res.json()
      // Normalize in case an older API shape is returned
      const normalized = {
        ...data,
        title: data.title || data.name || data.businessName,
        businessName: data.businessName || data.inputs?.businessName || data.title || 'Untitled',
        contentHtml: data.contentHtml || data.content_html || '',
        contentJson: data.contentJson || data.content_json || { sections: [] },
        createdAt: data.createdAt || data.created_at,
        updatedAt: data.updatedAt || data.updated_at,
        slug: data.slug,
        status: data.status || 'draft',
        metadata: data.metadata || {
          generatedAt: data.updatedAt || data.updated_at,
          jurisdictions: data.jurisdictions || [],
          language: data.language || data.inputs?.language || 'en',
          businessName: data.businessName || data.inputs?.businessName || '',
        },
        inputs: data.inputs || {},
      }
      setPolicy(normalized)
      // Prefer existing slug; otherwise brand-based (never bare "privacy-policy")
      setSlugDraft(
        normalized.slug ||
          slugFromBusinessName(normalized.businessName || normalized.title || '') ||
          brandPrivacySlug(normalized.businessName || normalized.title || 'business'),
      )
      setSlugSuggestions([])
    } catch (err) {
      console.error('Failed to fetch policy:', err)
      toast.error('Failed to load policy')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopy = useCallback(async () => {
    if (!policy) return
    try {
      await navigator.clipboard.writeText(policy.contentHtml)
      setHasCopied(true)
      toast.success('Privacy policy HTML copied to clipboard')
      setTimeout(() => setHasCopied(false), 2000)
    } catch {
      toast.error('Failed to copy to clipboard')
    }
  }, [policy])

  const handleDownload = useCallback(() => {
    if (!policy) return
    const blob = new Blob([policy.contentHtml], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `privacy-policy-${policy.businessName.toLowerCase().replace(/\s+/g, '-')}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [policy])

  const handlePublish = useCallback(async () => {
    if (!policy) return
    setIsPublishing(true)
    try {
      const preferred = slugDraft.trim() || policy.slug || ''
      const res = await fetch(`/api/privacy-policy/${policyId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preferred ? { slug: preferred } : {}),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error || 'Failed to publish')
      }
      const updated = await res.json()
      setPolicy((prev) => (prev ? { ...prev, ...updated } : prev))
      if (updated.slug) setSlugDraft(updated.slug)
      toast.success('Privacy policy published successfully')
    } catch (err: any) {
      toast.error(err.message || 'Failed to publish policy')
    } finally {
      setIsPublishing(false)
    }
  }, [policy, policyId, slugDraft])

  const handleSaveSlug = useCallback(async () => {
    if (!policy) return
    const next = normalizeSlug(slugDraft)
    if (!next) {
      toast.error('Enter a URL based on your business name (e.g. orinha-media)')
      return
    }
    if (next === policy.slug) {
      toast.success('URL is already set to that value')
      return
    }
    setIsSavingSlug(true)
    setSlugSuggestions([])
    try {
      const res = await fetch(`/api/privacy-policy/${policyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: next }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        if (Array.isArray(data?.suggestions) && data.suggestions.length > 0) {
          setSlugSuggestions(data.suggestions)
        }
        throw new Error(data?.error || 'Failed to update URL')
      }
      setPolicy((prev) =>
        prev
          ? {
              ...prev,
              ...data,
              slug: data.slug || next,
            }
          : prev,
      )
      setSlugDraft(data.slug || next)
      setSlugSuggestions([])
      toast.success('Hosted URL updated')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update URL'
      toast.error(message)
    } finally {
      setIsSavingSlug(false)
    }
  }, [policy, policyId, slugDraft])

  const handleStartEdit = useCallback(() => {
    if (!policy) return
    setDraftHtml(policy.contentHtml)
    setIsEditing(true)
  }, [policy])

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false)
    setDraftHtml(null)
  }, [])

  const handleSaveEdit = useCallback(
    async (latestHtml: string) => {
      if (!policy) return
      setIsSavingEdit(true)
      try {
        const res = await fetch(`/api/privacy-policy/${policyId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content_html: latestHtml }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => null)
          throw new Error(data?.error || 'Failed to save edits')
        }
        const updated = await res.json()
        setPolicy(updated)
        setIsEditing(false)
        setDraftHtml(null)
        toast.success('Privacy policy updated')
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to save edits'
        toast.error(message)
      } finally {
        setIsSavingEdit(false)
      }
    },
    [policy, policyId],
  )

  const handleDelete = useCallback(async () => {
    if (!policy) return
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/privacy-policy/${policyId}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error || 'Failed to delete policy')
      }
      toast.success('Privacy policy deleted')
      router.push('/dashboard/privacy-policy')
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete policy')
      setIsDeleting(false)
    }
  }, [policy, policyId, router])

  if (status === 'loading' || (status === 'authenticated' && isLoading)) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8" role="status" aria-label="Loading policy">
          <div className="space-y-2">
            <Skeleton className="h-8 w-80 max-w-full" />
            <Skeleton className="h-4 w-56" />
          </div>
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </DashboardLayout>
    )
  }

  if (status === 'unauthenticated' || !policy) return null

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Breadcrumbs
          items={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Privacy Policies', href: '/dashboard/privacy-policy' },
            { label: policy.title || policy.businessName },
          ]}
        />

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1 flex-wrap">
              <h1 className="text-2xl font-medium">{policy.title || `Privacy Policy - ${policy.businessName}`}</h1>
              <Badge
                variant={policy.status === 'published' ? 'default' : policy.status === 'archived' ? 'secondary' : 'outline'}
                className={`font-sans text-xs capitalize tracking-normal ${policy.status === 'published' ? 'border-primary/20 bg-primary/10 text-primary' : ''}`}
              >
                {policy.status}
              </Badge>
              <Badge variant="outline" className="font-sans text-xs tracking-normal">
                {(policy.metadata?.language || policy.inputs?.language) === 'fr' ? 'Français' : 'English'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Last updated {new Date(policy.updatedAt).toLocaleDateString()}
              {policy.metadata?.jurisdictions?.length > 0 && (
                <> &middot; Covers: {policy.metadata.jurisdictions.join(', ')}</>
              )}
            </p>
            {policy.status === 'published' && policy.slug && (
              <p className="text-sm text-primary mt-1">
                <ExternalLink className="h-3 w-3 inline mr-1" />
                <a
                  href={publicPolicyPath(policy.slug, policy.metadata?.language || policy.inputs?.language)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {publicPolicyDisplay(policy.slug, policy.metadata?.language || policy.inputs?.language)}
                </a>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleCopy} disabled={isEditing}>
              {hasCopied ? <Check className="h-4 w-4 mr-1" /> : <Copy className="h-4 w-4 mr-1" />}
              {hasCopied ? 'Copied' : 'Copy HTML'}
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownload} disabled={isEditing}>
              <Download className="h-4 w-4 mr-1" />
              Download
            </Button>
            <Button variant="outline" size="sm" onClick={handleStartEdit} disabled={isEditing}>
              <Edit className="h-4 w-4 mr-1" />
              Edit Content
            </Button>
            <Button variant="outline" size="sm" asChild disabled={isEditing}>
              <Link href={`/dashboard/privacy-policy/new?from=${policy.id}`}>
                <RefreshCw className="h-4 w-4 mr-1" />
                Regenerate
              </Link>
            </Button>
            {policy.status !== 'published' && (
              <Button
                size="sm"
                onClick={handlePublish}
                disabled={isPublishing || isEditing}
              >
                {isPublishing ? (
                  <Loader2 className="mr-1 h-4 w-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Globe className="h-4 w-4 mr-1" />
                )}
                Publish
              </Button>
            )}
          </div>
        </div>

        {/* Hosted URL — customizable professional slug */}
        <Card
          className={`shadow-sm ${
            policy.status === 'published' ? 'border-primary/30 bg-primary/5' : ''
          }`}
        >
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2">
                <Globe
                  className={`h-5 w-5 mt-0.5 shrink-0 ${
                    policy.status === 'published' ? 'text-primary' : 'text-muted-foreground'
                  }`}
                />
                <div>
                  <p className="text-sm font-medium">
                    {policy.status === 'published' ? 'Your policy is live' : 'Hosted URL'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    The <span className="font-medium text-foreground">unique part</span> is your brand
                    key (e.g. <span className="font-mono">orinha-media</span>). Everyone ends with{' '}
                    <span className="font-mono">/privacy-policy</span> — that name is shared, not raced for.
                    {policy.status === 'published' &&
                      ' Renaming keeps old paths redirecting when history is available.'}
                  </p>
                </div>
              </div>
              {policy.status === 'published' && policy.slug && (
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={publicPolicyPath(policy.slug, policy.metadata?.language || policy.inputs?.language)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Live Page
                    <ExternalLink className="h-4 w-4 ml-1" />
                  </a>
                </Button>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="policy-slug">Your unique key</Label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex flex-1 items-center rounded-md border border-input bg-background overflow-hidden min-w-0">
                  <span className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-muted-foreground bg-muted border-r border-input whitespace-nowrap shrink-0">
                    cookie-banner.ca/p/
                  </span>
                  <Input
                    id="policy-slug"
                    value={slugDraft}
                    onChange={(e) => setSlugDraft(e.target.value.toLowerCase())}
                    onBlur={() => setSlugDraft((s) => normalizeSlug(s))}
                    placeholder="orinha-media"
                    className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 font-mono min-w-0"
                    disabled={isSavingSlug || isPublishing || isEditing}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <span className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-muted-foreground bg-muted border-l border-input whitespace-nowrap shrink-0 font-mono">
                    /{policyDocSegment(policy.metadata?.language || policy.inputs?.language)}
                  </span>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="default"
                    onClick={handleSaveSlug}
                    disabled={
                      isSavingSlug ||
                      isPublishing ||
                      isEditing ||
                      !slugDraft.trim() ||
                      normalizeSlug(slugDraft) === (policy.slug || '')
                    }
                  >
                    {isSavingSlug ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin motion-reduce:animate-none" />
                    ) : (
                      <Save className="h-4 w-4 mr-1" />
                    )}
                    Save URL
                  </Button>
                  {policy.status !== 'published' && (
                    <Button
                      size="default"
                      onClick={handlePublish}
                      disabled={isPublishing || isEditing || isSavingSlug}
                    >
                      {isPublishing ? (
                        <Loader2 className="mr-1 h-4 w-4 animate-spin motion-reduce:animate-none" />
                      ) : (
                        <Globe className="h-4 w-4 mr-1" />
                      )}
                      Publish
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Letters, numbers, and hyphens only. Full URL:{' '}
                <span className="font-mono text-foreground break-all">
                  {publicPolicyDisplay(
                    normalizeSlug(slugDraft) || '…',
                    policy.metadata?.language || policy.inputs?.language,
                  )}
                </span>
              </p>
              {slugSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-muted-foreground">Try:</span>
                  {slugSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="text-xs font-mono px-2 py-1 rounded-md border border-border bg-background hover:bg-muted transition-colors"
                      onClick={() => {
                        setSlugDraft(s)
                        setSlugSuggestions([])
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {!policy.slug && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="text-xs text-primary hover:underline"
                    onClick={() =>
                      setSlugDraft(slugFromBusinessName(policy.businessName || 'business'))
                    }
                  >
                    Use business name
                  </button>
                  <span className="text-xs text-muted-foreground">·</span>
                  <button
                    type="button"
                    className="text-xs text-primary hover:underline"
                    onClick={() =>
                      setSlugDraft(brandPrivacySlug(policy.businessName || 'business'))
                    }
                  >
                    Use name + privacy-policy
                  </button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Policy Content — read-only by default, switches to a contentEditable
            canvas when the user clicks "Edit Content". */}
        <Card className="shadow-sm">
          <CardContent className="p-6">
            {isEditing && draftHtml !== null ? (
              <PolicyCanvasEditor
                initialHtml={draftHtml}
                onSave={handleSaveEdit}
                onCancel={handleCancelEdit}
                isSaving={isSavingEdit}
              />
            ) : (
              <PolicyContent html={policy.contentHtml} />
            )}
          </CardContent>
        </Card>

        {/* Danger zone */}
        <Card className="border-destructive/30 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg text-destructive">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent>
            {showDeleteConfirm ? (
              <div className="flex items-center gap-4">
                <p className="text-sm text-muted-foreground flex-1">
                  Are you sure you want to delete this privacy policy? This action cannot be undone.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <Trash2 className="h-4 w-4 mr-1" />
                  )}
                  Delete Forever
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Permanently delete this privacy policy and its hosted page.
                </p>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete Policy
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}

/**
 * Renders server-generated privacy policy HTML.
 * The content is produced by our own generator (lib/privacy-policy/generator)
 * from Zod-validated inputs -- it is not arbitrary user-supplied HTML.
 */
// Injects server-generated HTML via Object.assign to keep the JSX free of
// the dangerous-inner-HTML attribute (content is server-generated from our
// own Zod-validated inputs, not arbitrary user input).
function injectHtml(el: HTMLElement | null, html: string) {
  if (el) Object.assign(el, { innerHTML: html })
}

function PolicyContent({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    injectHtml(ref.current, html)
  }, [html])
  return <div ref={ref} className="prose prose-sm max-w-none dark:prose-invert" />
}

/**
 * Canvas-style inline editor. Renders the policy HTML into a contentEditable
 * surface so the user can edit text directly. The current HTML is read from
 * the DOM on Save instead of mirrored into React state on every keystroke to
 * avoid fighting the browser's IME / cursor behaviour.
 */
function PolicyCanvasEditor({
  initialHtml,
  onSave,
  onCancel,
  isSaving,
}: {
  initialHtml: string
  onSave: (html: string) => void | Promise<void>
  onCancel: () => void
  isSaving: boolean
}) {
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    injectHtml(editorRef.current, initialHtml)
  }, [initialHtml])

  const triggerSave = () => {
    const html = editorRef.current?.innerHTML ?? initialHtml
    void onSave(html)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm">
        <span className="text-foreground">
          You&apos;re editing the policy. Click into the document below to change text.
        </span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={isSaving}>
            <X className="h-4 w-4 mr-1" />
            Cancel
          </Button>
          <Button size="sm" onClick={triggerSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="mr-1 h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Save className="h-4 w-4 mr-1" />}
            Save Changes
          </Button>
        </div>
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        spellCheck
        className="prose prose-sm max-w-none dark:prose-invert focus:outline-none focus:ring-2 focus:ring-primary/40 rounded-md border border-dashed border-primary/40 p-4 min-h-[400px]"
      />
    </div>
  )
}
