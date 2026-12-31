'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Mail, Lock, User, ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react'
import Link from 'next/link'
import { AuthShell } from '@/components/auth/auth-shell'
import { toast } from 'react-hot-toast'
import {
  captureEvent,
  captureException,
  identifyUser,
  getPostHogRequestHeaders,
  stashPostHogIdentity,
} from '@/lib/analytics'
import { readBuyPath } from '@/lib/buy-flow'
import { pointsFor } from '@/lib/plan-copy'
import { newPricingOn, planLabelFor, priceWords } from '@/lib/plan-settings'
import { getPasswordRuleStates, getSignupFieldErrors, resolveSignupCallbackUrl } from '@/lib/signup-form'

function SignUpContent() {
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [agreeToTerms, setAgreeToTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string; terms?: string }>({})
  const [passwordStrength, setPasswordStrength] = useState(0)
  const router = useRouter()
  const rawCallbackUrl = searchParams.get('callbackUrl')
  // Prevent open redirect — only allow relative paths. Cookie-banner signups land in the builder.
  const callbackUrl = resolveSignupCallbackUrl(rawCallbackUrl)
  // With the new pricing: the plan they are buying. Without it, the one Pro there was.
  const buying = newPricingOn() ? readBuyPath(callbackUrl) : null
  const isUpgradeFlow = !newPricingOn() && callbackUrl.startsWith('/upgrade')
  // Attribute funnel correctly when returning to free tools after signup
  const product =
    callbackUrl.includes('/tools/privacy-policy') || callbackUrl.includes('/dashboard/privacy')
      ? 'privacy'
      : 'banner'

  // Pre-fill email from query parameter or banner config
  useEffect(() => {
    const emailParam = searchParams.get('email')
    if (emailParam) {
      setEmail(decodeURIComponent(emailParam))
    } else {
      const bannerConfig = localStorage.getItem('pendingBannerConfig')
      if (bannerConfig) {
        try {
          const config = JSON.parse(bannerConfig)
          if (config.email) {
            setEmail(config.email)
          }
        } catch (error) {
          console.error('Error parsing banner config:', error)
        }
      }
    }
  }, [searchParams])

  // Password strength checker
  useEffect(() => {
    let strength = 0
    if (password.length >= 8) strength += 1
    if (/[A-Z]/.test(password)) strength += 1
    if (/[a-z]/.test(password)) strength += 1
    if (/[0-9]/.test(password)) strength += 1
    if (/[^A-Za-z0-9]/.test(password)) strength += 1
    setPasswordStrength(strength)
  }, [password])

  const handleGoogleSignUp = async () => {
    setIsGoogleLoading(true)
    captureEvent('signup_started', { method: 'google', product }, { sendInstantly: true })
    stashPostHogIdentity()
    try {
      await signIn('google', { callbackUrl })
    } catch (error) {
      console.error('Google sign up error:', error)
      captureException(error, { context: 'google_signup' })
      setError('An error occurred during Google sign up.')
      setIsGoogleLoading(false)
    }
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    captureEvent('signup_started', { method: 'credentials', product }, { sendInstantly: true })
    stashPostHogIdentity()

    const nextFieldErrors = getSignupFieldErrors({ name, email, password, agreeToTerms })
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError(nextFieldErrors.password || nextFieldErrors.terms || nextFieldErrors.email || nextFieldErrors.name || 'Please fix the highlighted fields')
      setIsLoading(false)
      return
    }
    setFieldErrors({})

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getPostHogRequestHeaders(),
        },
        body: JSON.stringify({
          name,
          email,
          password,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success('Account created successfully! Welcome to Cookie Banner!')

        if (data.user?.id) {
          identifyUser(data.user.id, {
            email: data.user.email || email,
            name: data.user.name || name,
          })
        }
        // signup_completed is captured server-side in /api/auth/register
        
        // Auto sign-in after successful registration
        const signInResult = await signIn('credentials', {
          email,
          password,
          redirect: false,
        })

        if (signInResult?.ok) {
          // refresh so useSession on the destination sees the new cookie immediately
          router.push(callbackUrl)
          router.refresh()
        } else {
          router.push(`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`)
        }
      } else {
        setError(data.error || 'Failed to create account')
      }
    } catch (error) {
      console.error('Registration error:', error)
      captureException(error, { context: 'credentials_signup' })
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const getPasswordStrengthColor = () => {
    if (passwordStrength <= 2) return 'bg-destructive'
    if (passwordStrength <= 3) return 'bg-yellow-500'
    return 'bg-primary'
  }

  const getPasswordStrengthText = () => {
    if (passwordStrength <= 2) return 'Weak'
    if (passwordStrength <= 3) return 'Medium'
    return 'Strong'
  }

  const passwordRules = getPasswordRuleStates(password)

  return (
    <AuthShell
      heading={buying ? `Create your account to get ${planLabelFor(buying.plan)}` : isUpgradeFlow ? 'Create your account to complete your Pro upgrade' : 'A cookie banner on your site in minutes'}
      points={
        buying
          ? pointsFor(buying.plan).points.map(({ text }) => text)
          : isUpgradeFlow
          ? [
              'All Pro features unlocked immediately',
              'Every new feature we ship, automatically',
              'PIPEDA, Law 25, GDPR and CCPA modes',
              '16 banner languages',
            ]
          : [
              'Free for one banner, no credit card',
              product === 'privacy'
                ? 'Copy your policy, then create a banner in minutes'
                : 'One script tag on WordPress, Shopify or any site',
              'PIPEDA, Law 25, GDPR and CCPA modes',
              '16 banner languages',
            ]
      }
    >
      <div className="space-y-5 sm:space-y-8">
          <div className="">
            <h1 className="text-2xl sm:text-[32px] font-medium leading-tight tracking-[-0.015em] text-foreground">Create an account</h1>
            <p className="mt-2 text-muted-foreground">
              {buying
                ? `${planLabelFor(buying.plan)}, ${priceWords(buying.plan, buying.period)}. You pay in the next step.`
                : product === 'privacy'
                ? 'You\'ll return to your privacy policy so you can copy it, then create a cookie banner.'
                : 'Get started with your free account'}
            </p>
          </div>

          <div className="space-y-4 sm:space-y-6">
            {/* Google Sign Up */}
            <Button
              variant="outline"
              className="w-full h-12 sm:h-14 text-base font-semibold border-border hover:bg-muted hover:text-foreground relative shadow-sm"
              onClick={handleGoogleSignUp}
              disabled={isLoading || isGoogleLoading}
            >
              {isGoogleLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <div className="flex items-center justify-center gap-3">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span>Sign up with Google</span>
                </div>
              )}
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="bg-background px-3 text-muted-foreground">or sign up with email</span>
              </div>
            </div>

            {error && (
              <Alert variant="destructive" className="bg-destructive/10 border-destructive/30 text-destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSignUp} className="space-y-3 sm:space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 text-muted-foreground w-5 h-5" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="Jane Smith"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }))
                    }}
                    autoComplete="name"
                    autoFocus
                    className={`pl-10 h-11 rounded-md border-border bg-background text-foreground placeholder:text-muted-foreground ${fieldErrors.name ? 'border-destructive' : ''}`}
                    required
                    disabled={isLoading || isGoogleLoading}
                    aria-invalid={!!fieldErrors.name}
                  />
                </div>
                {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 text-muted-foreground w-5 h-5" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }))
                    }}
                    autoComplete="email"
                    className={`pl-10 h-11 rounded-md border-border bg-background text-foreground placeholder:text-muted-foreground ${fieldErrors.email ? 'border-destructive' : ''}`}
                    required
                    disabled={isLoading || isGoogleLoading}
                    aria-invalid={!!fieldErrors.email}
                  />
                </div>
                {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 text-muted-foreground w-5 h-5" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }))
                    }}
                    autoComplete="new-password"
                    className={`pl-10 pr-10 h-11 rounded-md border-border bg-background text-foreground placeholder:text-muted-foreground ${fieldErrors.password ? 'border-destructive' : ''}`}
                    required
                    disabled={isLoading || isGoogleLoading}
                    aria-describedby="password-requirements"
                    aria-invalid={!!fieldErrors.password}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                    disabled={isLoading || isGoogleLoading}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <ul id="password-requirements" className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground pt-1">
                  {passwordRules.map((rule) => (
                    <li key={rule.id} className={rule.met ? 'text-primary' : fieldErrors.password ? 'text-destructive' : ''}>
                      {rule.met ? '✓' : '○'} {rule.label}
                    </li>
                  ))}
                </ul>
                {fieldErrors.password && (
                  <p className="text-sm text-destructive font-medium" role="alert">
                    {fieldErrors.password}
                  </p>
                )}
                {password && (
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 bg-muted rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-300 ${getPasswordStrengthColor()}`}
                        style={{ width: `${(passwordStrength / 5) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground font-medium">{getPasswordStrengthText()}</span>
                  </div>
                )}
              </div>

              <div
                className={`flex items-start gap-3 rounded-lg border p-3 ${
                  fieldErrors.terms || error.toLowerCase().includes('terms') ? 'border-destructive/40 bg-destructive/10' : 'border-border'
                }`}
              >
                <Checkbox
                  id="terms"
                  checked={agreeToTerms}
                  onCheckedChange={(checked) => {
                    setAgreeToTerms(checked === true)
                    if (fieldErrors.terms) setFieldErrors((prev) => ({ ...prev, terms: undefined }))
                  }}
                  disabled={isLoading || isGoogleLoading}
                  className="mt-0.5 size-5"
                  aria-invalid={!!fieldErrors.terms}
                />
                <Label htmlFor="terms" className="font-normal text-sm text-muted-foreground leading-snug cursor-pointer">
                  I agree to the{' '}
                  <Link href="/terms" className="text-primary hover:underline underline-offset-4" onClick={(e) => e.stopPropagation()}>
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link href="/privacy-policy" className="text-primary hover:underline underline-offset-4" onClick={(e) => e.stopPropagation()}>
                    Privacy Policy
                  </Link>
                </Label>
              </div>
              {fieldErrors.terms && (
                <p className="text-sm text-destructive font-medium" role="alert">
                  {fieldErrors.terms}
                </p>
              )}

              <Button
                type="submit"
                className="h-11 w-full mt-2 disabled:opacity-50"
                disabled={isLoading || isGoogleLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <div className="flex items-center gap-2">
                    <span>{buying ? 'Continue to payment' : 'Create account'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link
                href={`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`}
                className="font-medium text-primary hover:underline underline-offset-4"
              >
                Sign in
              </Link>
            </p>
          </div>
      </div>
    </AuthShell>
  )
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>}>
      <SignUpContent />
    </Suspense>
  )
}
