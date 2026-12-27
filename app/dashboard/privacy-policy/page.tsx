'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { Breadcrumbs } from '@/components/dashboard/breadcrumbs'
import { Plus, FileText, ExternalLink } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/dashboard/page-header'
import { toast } from 'react-hot-toast'
import { publicPolicyDisplay } from '@/lib/privacy-policy/hosted-url'

interface SavedPolicy {
  id: string
  title: string
  businessName: string
  status: 'draft' | 'published' | 'archived'
  slug?: string
  language?: string
  createdAt: string
  updatedAt: string
}

export default function PrivacyPoliciesPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [policies, setPolicies] = useState<SavedPolicy[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
    }
  }, [status, router])

  useEffect(() => {
    if (session) {
      fetchPolicies()
    }
  }, [session])

  const fetchPolicies = async () => {
    try {
      const res = await fetch('/api/privacy-policy')
      if (res.status === 401) {
        router.push('/auth/signin')
        return
      }
      if (!res.ok) throw new Error('Failed to fetch policies')
      const data = await res.json()
      // API returns { policies } (and legacy { data }) — accept either shape.
      const list = Array.isArray(data.policies)
        ? data.policies
        : Array.isArray(data.data)
          ? data.data
          : []
      setPolicies(
        list.map((p: any) => ({
          id: p.id,
          title: p.title || p.name || p.businessName || 'Untitled policy',
          businessName: p.businessName || p.title || p.name || 'Untitled',
          status: p.status || 'draft',
          slug: p.slug,
          language: p.language || 'en',
          createdAt: p.createdAt || p.created_at || new Date().toISOString(),
          updatedAt: p.updatedAt || p.updated_at || new Date().toISOString(),
        })),
      )
    } catch (err) {
      console.error('Failed to fetch policies:', err)
      toast.error('Failed to load privacy policies')
    } finally {
      setIsLoading(false)
    }
  }

  if (status === 'loading' || (status === 'authenticated' && isLoading)) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8" role="status" aria-label="Loading privacy policies">
          <div className="space-y-2">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border border-border bg-card p-6 shadow-sm">
              <div className="space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
      </DashboardLayout>
    )
  }

  if (status === 'unauthenticated') return null

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Breadcrumbs
          items={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Privacy Policies' },
          ]}
        />

        <PageHeader
          title="Privacy Policies"
          description="Create, manage, and publish privacy policies for your websites."
          actions={
            <Button asChild>
              <Link href="/dashboard/privacy-policy/new">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Create New Policy
              </Link>
            </Button>
          }
        />

        {policies.length === 0 ? (
          <Card className="shadow-sm">
            <CardContent className="flex flex-col items-center justify-center px-4 py-16">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 text-primary">
                <FileText className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mb-2 text-lg font-medium">No privacy policies yet</h3>
              <p className="text-muted-foreground mb-4 text-center max-w-md">
                Generate a policy tailored to your business, then publish it to a clean hosted URL
                (e.g. cookie-banner.ca/p/your-brand/privacy-policy).
              </p>
              <p className="text-sm text-muted-foreground mb-6 text-center max-w-md">
                Need French? On step 1 choose <span className="font-medium text-foreground">Français</span>
                — selecting Quebec suggests French automatically. You can keep separate EN and FR policies.
              </p>
              <Button asChild>
                <Link href="/dashboard/privacy-policy/new">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Policy
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {policies.map((policy) => (
              <Card key={policy.id} className="shadow-sm transition-shadow duration-150 hover:shadow-md">
                <CardContent className="p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h3 className="truncate font-medium">{policy.title || policy.businessName}</h3>
                        <Badge
                          variant={policy.status === 'published' ? 'default' : policy.status === 'archived' ? 'secondary' : 'outline'}
                          className={`font-sans text-xs capitalize tracking-normal ${policy.status === 'published' ? 'border-primary/20 bg-primary/10 text-primary' : ''}`}
                        >
                          {policy.status}
                        </Badge>
                        <Badge variant="outline" className="font-sans text-xs tracking-normal">
                          {policy.language === 'fr' ? 'FR' : 'EN'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {policy.businessName} &middot; Updated {new Date(policy.updatedAt).toLocaleDateString()}
                      </p>
                      {policy.status === 'published' && policy.slug && (
                        <p className="mt-1 break-all text-sm text-primary">
                          <ExternalLink className="h-3 w-3 inline mr-1" />
                          {publicPolicyDisplay(policy.slug, policy.language)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/dashboard/privacy-policy/${policy.id}`}>
                          View
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
