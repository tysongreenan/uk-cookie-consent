'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { 
  Target, 
  CheckCircle, 
  AlertCircle, 
  ExternalLink,
  BarChart3,
  Shield,
  Zap
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { Breadcrumbs } from '@/components/dashboard/breadcrumbs'
import { PageHeader } from '@/components/dashboard/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import Link from 'next/link'
import { BannerConfig } from '@/types'

interface BannerWithGA4 {
  id: string
  name: string
  config: BannerConfig
  ga4Settings: {
    enabled: boolean
    measurementId: string
    trackConsentEvents: boolean
    anonymizeIp: boolean
  }
}

export default function IntegrationsPage() {
  const { data: session } = useSession()
  const [banners, setBanners] = useState<BannerWithGA4[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null) // Track which banner is being saved
  
  useEffect(() => {
    if (session?.user?.id) {
      loadBannerConfig()
    }
  }, [session])

  const loadBannerConfig = async () => {
    try {
      const response = await fetch('/api/banners/simple')
      const data = await response.json()
      
      if (response.ok && data.banners && data.banners.length > 0) {
        const bannersWithGA4: BannerWithGA4[] = data.banners.map((banner: any) => {
          const gaSettings = banner.config?.integrations?.googleAnalytics || {
            enabled: false,
            measurementId: '',
            trackConsentEvents: true,
            anonymizeIp: true
          }
          
          return {
            id: banner.id,
            name: banner.name,
            config: banner.config,
            ga4Settings: gaSettings
          }
        })
        
        setBanners(bannersWithGA4)
      }
    } catch (error) {
      console.error('Error loading banner config:', error)
      toast.error('Failed to load banner configuration')
    } finally {
      setLoading(false)
    }
  }

  const saveGASettings = async (bannerId: string, bannerName: string, newSettings: any) => {
    setSaving(bannerId)
    try {
      // Validate measurement ID format
      if (newSettings.enabled && newSettings.measurementId) {
        const gaIdRegex = /^G-[A-Z0-9]{4,14}$/
        if (!gaIdRegex.test(newSettings.measurementId)) {
          toast.error('Invalid GA4 Measurement ID format. Expected: G-XXXXXXXXXX')
          setSaving(null)
          return
        }
      }

      // Find the banner and update its config
      const bannerIndex = banners.findIndex(b => b.id === bannerId)
      if (bannerIndex === -1) return

      const banner = banners[bannerIndex]
      const updatedConfig = {
        ...banner.config,
        integrations: {
          ...banner.config.integrations,
          googleAnalytics: newSettings
        }
      }

      const updateResponse = await fetch(`/api/banners/simple/${bannerId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          config: updatedConfig,
          name: bannerName
        }),
      })

      if (updateResponse.ok) {
        // Update local state
        const updatedBanners = [...banners]
        updatedBanners[bannerIndex] = {
          ...updatedBanners[bannerIndex],
          config: updatedConfig,
          ga4Settings: newSettings
        }
        setBanners(updatedBanners)
        toast.success(`Google Analytics settings saved for "${bannerName}"!`)
      } else {
        const data = await updateResponse.json().catch(() => null)
        toast.error(data?.error || 'Failed to save Google Analytics settings')
      }
    } catch (error) {
      console.error('Error saving GA settings:', error)
      toast.error('Failed to save Google Analytics settings')
    } finally {
      setSaving(null)
    }
  }

  const testGAConnection = (measurementId: string) => {
    if (!measurementId) {
      toast.error('Please enter a Measurement ID first')
      return
    }

    const gaIdRegex = /^G-[A-Z0-9]{4,14}$/
    if (!gaIdRegex.test(measurementId)) {
      toast.error('Invalid GA4 Measurement ID format. Expected: G-XXXXXXXXXX')
      return
    }

    // Measurement IDs can't be deep-linked (GA URLs use the numeric property ID),
    // so send the user to Tag Assistant to verify the tag instead
    window.open('https://tagassistant.google.com/', '_blank')
    toast.success('Measurement ID format is valid — opening Google Tag Assistant to verify your tag')
  }

  const updateBannerSettings = (bannerId: string, field: string, value: any) => {
    setBanners(prev => prev.map(banner => {
      if (banner.id === bannerId) {
        return {
          ...banner,
          ga4Settings: {
            ...banner.ga4Settings,
            [field]: value
          }
        }
      }
      return banner
    }))
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8" role="status" aria-label="Loading integrations">
          <div className="space-y-2">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
          {[0, 1].map((i) => (
            <div key={i} className="space-y-4 rounded-lg border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
              </div>
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
        {/* Breadcrumbs */}
        <Breadcrumbs items={[
          { label: 'Cookie Banner' },
          { label: 'Integrations' }
        ]} />

        {/* Header */}
        <PageHeader
          title="Integrations"
          description="Connect Google Analytics to each banner individually for targeted tracking"
        />

        {/* Per-Banner GA4 Configuration */}
        <div className="space-y-6">
          {banners.length === 0 ? (
            <Card className="shadow-sm">
              <CardContent className="flex flex-col items-center p-10 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <BarChart3 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mb-2 text-lg font-medium">No Banners Found</h3>
                <p className="mb-5 text-muted-foreground">
                  Create a banner first to configure Google Analytics integration.
                </p>
                <Button asChild>
                  <Link href="/dashboard/builder">Create a banner</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            banners.map((banner) => (
              <Card key={banner.id} className="shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <BarChart3 className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          {banner.name}
                          <Badge variant="outline" className="font-sans text-xs normal-case tracking-normal">Banner</Badge>
                        </CardTitle>
                        <CardDescription>
                          Configure GA4 tracking for this specific banner
                        </CardDescription>
                      </div>
                    </div>
                    <Switch
                      checked={banner.ga4Settings.enabled}
                      onCheckedChange={(checked) => updateBannerSettings(banner.id, 'enabled', checked)}
                      disabled={saving === banner.id}
                    />
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-6">
                  {banner.ga4Settings.enabled && (
                    <>
                      {/* Measurement ID Input */}
                      <div className="space-y-2">
                        <Label htmlFor={`measurementId-${banner.id}`} className="flex items-center gap-2">
                          Measurement ID
                          <span className="text-destructive">*</span>
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            id={`measurementId-${banner.id}`}
                            placeholder="G-XXXXXXXXXX"
                            value={banner.ga4Settings.measurementId}
                            onChange={(e) => updateBannerSettings(banner.id, 'measurementId', e.target.value.toUpperCase())}
                            className="font-mono"
                            disabled={saving === banner.id}
                          />
                          <Button
                            variant="outline"
                            onClick={() => testGAConnection(banner.ga4Settings.measurementId)}
                            disabled={!banner.ga4Settings.measurementId || saving === banner.id}
                          >
                            <ExternalLink className="w-4 h-4 mr-2" />
                            Test
                          </Button>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Find your Measurement ID in your GA4 property settings
                        </p>
                      </div>

                      {/* Advanced Settings */}
                      <div className="space-y-4">
                        <h3 className="font-medium">Advanced Settings</h3>
                        
                        <div className="flex items-center justify-between">
                          <div>
                            <Label htmlFor={`trackConsentEvents-${banner.id}`}>Track Consent Events</Label>
                            <p className="text-sm text-muted-foreground">
                              Send accept/reject/dismiss events to Google Analytics
                            </p>
                          </div>
                          <Switch
                            id={`trackConsentEvents-${banner.id}`}
                            checked={banner.ga4Settings.trackConsentEvents}
                            onCheckedChange={(checked) => updateBannerSettings(banner.id, 'trackConsentEvents', checked)}
                            disabled={saving === banner.id}
                          />
                        </div>

                        <div className="flex items-center justify-between">
                          <div>
                            <Label htmlFor={`anonymizeIp-${banner.id}`}>Anonymize IP Addresses</Label>
                            <p className="text-sm text-muted-foreground">
                              Recommended for privacy compliance
                            </p>
                          </div>
                          <Switch
                            id={`anonymizeIp-${banner.id}`}
                            checked={banner.ga4Settings.anonymizeIp}
                            onCheckedChange={(checked) => updateBannerSettings(banner.id, 'anonymizeIp', checked)}
                            disabled={saving === banner.id}
                          />
                        </div>
                      </div>

                      {/* Info Alert */}
                      <Alert>
                        <Shield className="h-4 w-4" />
                        <AlertDescription>
                          <div className="mb-1 font-medium">Loads only after consent</div>
                          GA4 tracking only activates when users accept cookies. No data is collected without consent.
                        </AlertDescription>
                      </Alert>
                    </>
                  )}

                  {/* Save Button */}
                  <div className="flex justify-end">
                    <Button 
                      onClick={() => saveGASettings(banner.id, banner.name, banner.ga4Settings)}
                      disabled={saving === banner.id || (banner.ga4Settings.enabled && !banner.ga4Settings.measurementId)}
                    >
                      {saving === banner.id ? (
                        <>
                          <div className="mr-2 h-4 w-4 animate-spin rounded-full border-b-2 border-current motion-reduce:animate-none" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Save Settings
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Help Section */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5" />
              How It Works
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h3 className="mb-2 font-medium">Automatic Injection</h3>
                <p className="text-sm text-muted-foreground">
                  When users accept cookies, GA4 tracking code is automatically injected into their browser.
                  No manual setup required on your website.
                </p>
              </div>
              <div>
                <h3 className="mb-2 font-medium">Consent Events</h3>
                <p className="text-sm text-muted-foreground">
                  Track user consent decisions as custom events in GA4, helping you understand 
                  your banner's effectiveness and user behavior.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
