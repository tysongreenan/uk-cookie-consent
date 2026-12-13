'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import Link from 'next/link'
import { Shield, Mail, Lock, User, ArrowRight, Loader2, Chrome } from 'lucide-react'
import { toast } from 'react-hot-toast'
import {
  captureEvent,
  captureException,
  identifyUser,
  getPostHogRequestHeaders,
  stashPostHogIdentity,
} from '@/lib/analytics'

function PrivacySignUpContent() {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [agreeToTerms, setAgreeToTerms] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    captureEvent('signup_started', { method: 'credentials', product: 'privacy' }, { sendInstantly: true })
    stashPostHogIdentity()

    if (password.length < 8) {
      setError('Password must be at least 8 characters long')
      setIsLoading(false)
      return
    }

    if (!agreeToTerms) {
      setError('Please agree to the Terms of Service and Privacy Policy')
      setIsLoading(false)
      return
    }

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
          product: 'privacy',
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success('Account created! Welcome to Privacy Manager.')

        if (data.user?.id) {
          identifyUser(data.user.id, {
            email: data.user.email || email,
            name: data.user.name || name,
          })
        }
        // signup_completed is captured server-side in /api/auth/register

        const signInResult = await signIn('credentials', {
          email,
          password,
          redirect: false,
        })

        if (signInResult?.ok) {
          router.push('/dashboard/privacy')
        } else {
          router.push('/auth/signin')
        }
      } else {
        setError(data.error || 'Failed to create account')
      }
    } catch (error) {
      captureException(error, { context: 'privacy_signup' })
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/60 px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-primary rounded-2xl mb-4">
            <Shield className="w-7 h-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-foreground">Privacy Manager</h1>
          <p className="text-muted-foreground mt-2">
            Take control of cookie banners with our Chrome extension.
            <br />
            Set your preferences once, browse freely.
          </p>
        </div>

        {/* Features */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {[
            { icon: Chrome, text: 'Chrome Extension' },
            { icon: Shield, text: 'Auto-manage banners' },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 border border-border">
              <Icon className="h-4 w-4 text-primary" />
              <span className="text-xs text-muted-foreground">{text}</span>
            </div>
          ))}
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)] border border-border p-6">
          <form onSubmit={handleSignUp} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground block mb-1">Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full pl-10 pr-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground block mb-1">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full pl-10 pr-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground block mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ characters"
                  required
                  minLength={8}
                  className="w-full pl-10 pr-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={agreeToTerms}
                onChange={(e) => setAgreeToTerms(e.target.checked)}
                className="mt-0.5 rounded border-border"
              />
              <span className="text-xs text-muted-foreground">
                I agree to the <Link href="/terms" className="text-primary hover:underline">Terms of Service</Link> and <Link href="/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link>
              </span>
            </label>

            {error && (
              <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>
            )}

            <button
              type="submit"
              disabled={isLoading || !email || !password || !agreeToTerms}
              className="w-full flex items-center justify-center gap-2 bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-[#0a5f72] transition-colors disabled:opacity-50"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Create Account
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer links */}
        <div className="text-center mt-4 space-y-2">
          <p className="text-sm text-muted-foreground">
            Already have an account? <Link href="/auth/signin" className="text-primary font-medium hover:underline">Sign in</Link>
          </p>
          <p className="text-xs text-muted-foreground">
            Need cookie banner tools instead? <Link href="/auth/signup" className="text-primary hover:underline">Sign up for Banner Tools</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default function PrivacySignUpPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
      <PrivacySignUpContent />
    </Suspense>
  )
}
