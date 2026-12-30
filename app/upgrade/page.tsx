'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Check, Crown, Zap, Users, Palette, Upload, BarChart3, Shield, Clock, ArrowLeft, RefreshCw, Lock, Map, ArrowRight } from 'lucide-react'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { captureEvent } from '@/lib/analytics'
import { NewUpgradePage } from '@/components/pricing/new-upgrade-page'
import { newPricingOn } from '@/lib/plan-settings'
import { authUrlForUpgrade, checkoutBillingCycle, resolveBillingCycle, shouldAutoStartCheckout } from '@/lib/upgrade-flow'

function UpgradeContent() {
  const { data: session, status } = useSession()
  const searchParams = useSearchParams()
  const initialBilling = resolveBillingCycle(searchParams.get('billing'))
  const [billingCycle, setBillingCycle] = useState<'one_time' | 'annual'>(initialBilling)
  const autoCheckoutFired = useRef(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const isLifetimeUser = session?.user?.planTier === 'pro_lifetime' || session?.user?.planTier === 'pro'

  const handleUpgrade = useCallback(async () => {
    if (!session?.user?.id) {
      window.location.href = authUrlForUpgrade('signin', billingCycle)
      return
    }

    const cycle = checkoutBillingCycle(session.user.planTier, billingCycle)

    setIsLoading(true)
    setError('')
    captureEvent('checkout_started', {
      billing_cycle: cycle,
      current_plan: session.user.planTier || 'free',
    })

    try {
      const response = await fetch('/api/upgrade/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: session.user.id, billingCycle: cycle }),
      })

      const data = await response.json()

      if (data.error) {
        captureEvent('checkout_failed', {
          billing_cycle: cycle,
          failure_type: 'response',
        })
        setError(data.error)
        return
      }

      if (data.url) {
        window.location.href = data.url
      } else {
        captureEvent('checkout_failed', {
          billing_cycle: cycle,
          failure_type: 'response',
        })
        setError('Failed to create checkout session. Please try again.')
      }
    } catch {
      captureEvent('checkout_failed', {
        billing_cycle: cycle,
        failure_type: 'request',
      })
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }, [session, billingCycle])

  // Buyers who were sent to sign-in / sign-up come back with `checkout=1`:
  // take them straight to Stripe instead of making them find the button again.
  useEffect(() => {
    if (autoCheckoutFired.current || status !== 'authenticated') return
    const go = shouldAutoStartCheckout({
      checkoutParam: searchParams.get('checkout'),
      signedIn: Boolean(session?.user?.id),
      planTier: session?.user?.planTier,
      billing: billingCycle,
    })
    if (!go) return
    autoCheckoutFired.current = true
    // Drop the flag synchronously so Back from Stripe does not loop into checkout.
    window.history.replaceState(null, '', `/upgrade?billing=${billingCycle}`)
    void handleUpgrade()
  }, [status, session, billingCycle, searchParams, handleUpgrade])

  const proFeatures = [
    { icon: <Crown className="h-5 w-5" />, title: 'Unlimited Banners', desc: 'Create as many banners as you need' },
    { icon: <Shield className="h-5 w-5" />, title: 'PIPEDA & Law 25 Geo Rules', desc: 'Quebec opt-in, GPC, and region-specific consent' },
    { icon: <BarChart3 className="h-5 w-5" />, title: 'GA4 Analytics Integration', desc: 'Track consent events and impressions in Google Analytics' },
    { icon: <Zap className="h-5 w-5" />, title: 'Remove Branding', desc: 'Remove "Powered by cookie-banner.ca"' },
    { icon: <Users className="h-5 w-5" />, title: 'Team Collaboration', desc: 'Invite team members with role-based permissions' },
    { icon: <Palette className="h-5 w-5" />, title: '14 Custom Layouts', desc: 'Modal, slide-in, floating, and more' },
    { icon: <Upload className="h-5 w-5" />, title: 'Logo & Image Upload', desc: 'Add custom branding to your banners' },
  ]

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="pt-20 pb-12 px-4 max-w-2xl mx-auto text-center">
          <Crown className="h-16 w-16 mx-auto mb-6 text-primary" />
          <h1 className="text-4xl font-bold mb-4">
            {billingCycle === 'annual' ? 'Pro Annual — $99 USD/year' : 'Pro Lifetime — $99 USD once'}
          </h1>
          <p className="text-xl text-muted-foreground mb-8">
            Pro attaches to your account, so make a free one first (about a minute). You go straight to secure Stripe checkout after.
          </p>
          <Button size="lg" className="w-full max-w-md" asChild>
            <Link href={authUrlForUpgrade('signup', billingCycle)}>
              Continue to checkout
              <ArrowRight className="h-4 w-4 ml-2" />
            </Link>
          </Button>
          <p className="text-sm text-muted-foreground mt-4">
            Already have an account?{' '}
            <Link href={authUrlForUpgrade('signin', billingCycle)} className="text-primary hover:underline">
              Sign in and pay
            </Link>
          </p>
          <p className="text-xs text-muted-foreground mt-4">
            30-day money-back guarantee. All prices in US dollars.
          </p>
          <p className="text-sm text-muted-foreground mt-6">
            Want to see what&apos;s coming?{' '}
            <Link href="/roadmap" className="text-primary hover:underline font-medium">
              Browse the product roadmap
            </Link>
          </p>
        </div>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="pt-20 pb-12 px-4 max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <Link href="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
          <h1 className="text-4xl font-bold mb-4">
            {isLifetimeUser ? 'Upgrade to Annual' : 'Upgrade to Pro'}
          </h1>
          <p className="text-xl text-muted-foreground mb-6">
            {isLifetimeUser
              ? 'Get all new features as they launch for $49/year (loyalty discount)'
              : 'PIPEDA, Law 25, GDPR & CCPA — geo-targeting, GPC, and no branding'}
          </p>
        </div>

        {/* Billing toggle (hide for lifetime users — they only see annual) */}
        {!isLifetimeUser && (
          <div className="flex justify-center mb-10">
            <div className="flex flex-col items-center gap-3">
              <div className="inline-flex items-center rounded-full border p-1" role="group" aria-label="Choose a plan">
                <button
                  onClick={() => setBillingCycle('one_time')}
                  aria-pressed={billingCycle === 'one_time'}
                  className={`px-5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                    billingCycle === 'one_time'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Lifetime · $99 once
                </button>
                <button
                  onClick={() => setBillingCycle('annual')}
                  aria-pressed={billingCycle === 'annual'}
                  className={`px-5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                    billingCycle === 'annual'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Annual · $99/year
                </button>
              </div>
              <p className="text-sm text-muted-foreground text-center max-w-md">
                Same price, same Pro features today. Lifetime keeps them forever. Annual also adds every new feature we ship while you&apos;re subscribed.
              </p>
            </div>
          </div>
        )}

        {/* Plan card */}
        <Card className="border-primary shadow-lg max-w-2xl mx-auto mb-12">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-primary" />
                {isLifetimeUser ? 'Pro Annual' : billingCycle === 'annual' ? 'Pro Annual' : 'Pro Lifetime'}
              </CardTitle>
              {billingCycle === 'one_time' && !isLifetimeUser && (
                <Badge className="bg-primary text-primary-foreground">Most popular</Badge>
              )}
            </div>
            <CardDescription>
              {isLifetimeUser
                ? 'Everything you have now, plus all future features'
                : billingCycle === 'annual'
                  ? 'All current + future features, always updated'
                  : 'All current features, yours forever'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ul className="space-y-3">
              {proFeatures.map((f, i) => (
                <li key={i} className="flex items-start gap-3">
                  <div className="text-primary mt-0.5">{f.icon}</div>
                  <div>
                    <span className="text-sm font-medium">{f.title}</span>
                    <span className="text-xs text-muted-foreground ml-2">{f.desc}</span>
                  </div>
                </li>
              ))}
              <li className="flex items-start gap-3">
                <div className="text-primary mt-0.5">
                  {billingCycle === 'annual' || isLifetimeUser
                    ? <RefreshCw className="h-5 w-5" />
                    : <Clock className="h-5 w-5" />}
                </div>
                <div>
                  <span className="text-sm font-medium">
                    {billingCycle === 'annual' || isLifetimeUser
                      ? 'All Future Features Included'
                      : 'Current Features — Frozen at Purchase'}
                  </span>
                  <span className="text-xs text-muted-foreground ml-2">
                    {billingCycle === 'annual' || isLifetimeUser
                      ? 'Every new feature we ship is yours automatically'
                      : 'Security patches forever. New features require annual.'}
                  </span>
                </div>
              </li>
            </ul>

            {/* Roadmap link — show what's coming / what one-time misses */}
            <Link
              href="/roadmap"
              className="flex items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm transition-colors hover:bg-primary/10 hover:border-primary/30"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Map className="h-4 w-4 text-primary shrink-0" />
                <span className="text-muted-foreground">
                  {billingCycle === 'annual' || isLifetimeUser
                    ? "See what's coming on the roadmap — all included with annual"
                    : "See what you're missing — new features land on annual first"}
                </span>
              </div>
              <ArrowRight className="h-4 w-4 text-primary shrink-0" />
            </Link>

            <div className="border-t pt-6">
              <div className="text-center mb-4">
                <div className="text-3xl font-bold">
                  {isLifetimeUser ? '$49' : '$99'}
                  <span className="text-lg font-medium text-muted-foreground ml-1">USD</span>
                </div>
                <div className="text-sm text-muted-foreground">
                  {isLifetimeUser
                    ? '/year (loyalty discount — regular $99/year)'
                    : billingCycle === 'annual' ? '/year' : 'one-time payment'}
                </div>
              </div>

              <Button
                onClick={handleUpgrade}
                disabled={isLoading}
                className="w-full"
                size="lg"
              >
                {isLoading ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Crown className="h-4 w-4 mr-2" />
                    {isLifetimeUser
                      ? 'Upgrade to Annual — $49 USD/year'
                      : billingCycle === 'annual'
                        ? 'Start Annual Plan — $99 USD/year'
                        : 'Buy Lifetime — $99 USD'}
                  </>
                )}
              </Button>

              {error && (
                <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-md">
                  <p className="text-sm text-red-600 dark:text-red-400 text-center">{error}</p>
                </div>
              )}

              <p className="text-xs text-center text-muted-foreground mt-4">
                Secure checkout with Stripe. All prices in US dollars (USD). 30-day money-back guarantee. Cancel anytime.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Stripe checkout</span>
                <span className="inline-flex items-center gap-1"><Shield className="h-3 w-3" /> PIPEDA &amp; Law 25</span>
                <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> 30-day refund</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Comparison for non-lifetime users */}
        {!isLifetimeUser && billingCycle === 'one_time' && (
          <div className="max-w-2xl mx-auto text-center space-y-2">
            <p className="text-sm text-muted-foreground">
              Want all future features too?{' '}
              <button
                onClick={() => setBillingCycle('annual')}
                className="text-primary hover:underline font-medium"
              >
                Switch to annual ($99/year)
              </button>
            </p>
            <p className="text-sm text-muted-foreground">
              Or{' '}
              <Link href="/roadmap" className="text-primary hover:underline font-medium">
                browse the product roadmap
              </Link>
              {' '}to see what&apos;s planned.
            </p>
          </div>
        )}
        {!isLifetimeUser && billingCycle === 'annual' && (
          <div className="max-w-2xl mx-auto text-center">
            <p className="text-sm text-muted-foreground">
              Curious what&apos;s next?{' '}
              <Link href="/roadmap" className="text-primary hover:underline font-medium">
                View the product roadmap
              </Link>
            </p>
          </div>
        )}
        {isLifetimeUser && (
          <div className="max-w-2xl mx-auto text-center">
            <p className="text-sm text-muted-foreground">
              See everything you&apos;ll unlock:{' '}
              <Link href="/roadmap" className="text-primary hover:underline font-medium">
                View the product roadmap
              </Link>
            </p>
          </div>
        )}
      </div>

      <Footer />
    </div>
  )
}

export default function UpgradePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    }>
      {newPricingOn() ? <NewUpgradePage /> : <UpgradeContent />}
    </Suspense>
  )
}
