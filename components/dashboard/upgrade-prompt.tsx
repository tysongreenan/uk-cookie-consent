'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Crown, Zap, Users, Palette, Upload, BarChart3 } from 'lucide-react'
import Link from 'next/link'
import { newPricingOn, type MeteredPlan } from '@/lib/plan-settings'
import { NewUpgradePrompt } from './new-upgrade-prompt'

interface UpgradePromptProps {
  feature: string
  description?: string
  variant?: 'banner' | 'card' | 'inline'
  className?: string
  /** The cheapest plan with this feature. */
  plan?: MeteredPlan
}

export function UpgradePrompt({ 
  feature, 
  description, 
  variant = 'banner',
  className = '',
  plan = 'pro_annual',
}: UpgradePromptProps) {
  if (newPricingOn()) return <NewUpgradePrompt feature={feature} description={description} variant={variant} plan={plan} className={className} />

  const proFeatures = [
    { icon: <Crown className="h-4 w-4" />, text: 'Unlimited Banners' },
    { icon: <BarChart3 className="h-4 w-4" />, text: 'GA4 Analytics Integration' },
    { icon: <Zap className="h-4 w-4" />, text: 'Remove Branding' },
    { icon: <Users className="h-4 w-4" />, text: 'Team Collaboration' },
    { icon: <Palette className="h-4 w-4" />, text: '11 Custom Layouts' },
    { icon: <Upload className="h-4 w-4" />, text: 'Image Upload' }
  ]

  if (variant === 'banner') {
    return (
      <div className={`rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5 ${className}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Crown className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-medium text-foreground">{feature} is a Pro feature</h3>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {description || 'Pro adds unlimited banners, team members and analytics.'}
              </p>
            </div>
          </div>
          <Button asChild className="shrink-0">
            <Link href="/upgrade">
              <Zap className="mr-2 h-4 w-4" aria-hidden="true" />
              Upgrade to Pro - $99 USD
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  if (variant === 'card') {
    return (
      <Card className={`border-dashed shadow-sm ${className}`}>
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Crown className="h-6 w-6" />
          </div>
          <CardTitle className="text-lg">Pro Feature</CardTitle>
          <CardDescription>
            {feature} is available in Pro
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            {proFeatures.map((item, index) => (
              <div key={index} className="flex items-center space-x-2 text-sm">
                <div className="text-primary">{item.icon}</div>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
          <div className="pt-4 border-t">
            <div className="text-center mb-4">
              <div className="text-2xl font-medium">$99 <span className="text-base font-medium text-muted-foreground">USD</span></div>
              <div className="text-sm text-muted-foreground">One-time payment</div>
            </div>
            <Button asChild className="w-full">
              <Link href="/upgrade">
                <Crown className="h-4 w-4 mr-2" />
                Upgrade to Pro
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (variant === 'inline') {
    return (
      <div className={`inline-flex items-center space-x-2 ${className}`}>
        <Badge variant="secondary" className="font-sans normal-case tracking-normal">
          Pro
        </Badge>
        <span className="text-sm text-muted-foreground">
          {feature} available in Pro
        </span>
        <Button asChild size="sm" variant="outline">
          <Link href="/upgrade">
            Upgrade
          </Link>
        </Button>
      </div>
    )
  }

  return null
}
