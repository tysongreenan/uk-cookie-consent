'use client'

import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { signIn } from 'next-auth/react'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { captureEvent, captureException, getPostHogRequestHeaders, identifyUser, stashPostHogIdentity } from '@/lib/analytics'
import { signInErrorText } from '@/lib/sign-in-errors'
import { EMAIL_TAKEN, getPasswordRuleStates, getSignupFieldErrors, type SignupFieldErrors } from '@/lib/signup-form'
import { cn } from '@/lib/utils'

const FIELDS = ['name', 'email', 'password', 'terms'] as const
const TRY_AGAIN = 'Something went wrong. Please try again.'
const underlined = 'text-primary underline underline-offset-4'

/**
 * Make an account, or sign in to the one that has this email. The rules for names, emails and
 * passwords are lib/signup-form.ts and the register route, the same as on the sign-up page.
 */
export function AccountStep({ googleReturn, onSignedIn }: { googleReturn: string; onSignedIn: () => void }) {
  const form = useRef<HTMLFormElement>(null)
  /** `known`: they tried to sign up with an email that has an account. */
  const [mode, setMode] = useState<'new' | 'known' | 'signin'>('new')
  const [values, setValues] = useState({ name: '', email: '', password: '', agreeToTerms: false })
  const [errors, setErrors] = useState<SignupFieldErrors>({})
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<'form' | 'google' | 'reset' | null>(null)
  const isNew = mode === 'new'

  // Back from Google without signing in, the browser can show this as it was.
  useEffect(() => {
    const shown = (event: PageTransitionEvent) => { if (event.persisted) setBusy(null) }
    window.addEventListener('pageshow', shown)
    return () => window.removeEventListener('pageshow', shown)
  }, [])

  const focusOn = (name: string) => requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`#buy-${name}`)?.focus())
  const set = (change: Partial<typeof values>, field: keyof SignupFieldErrors) => {
    setValues((old) => ({ ...old, ...change }))
    if (errors[field]) setErrors((old) => ({ ...old, [field]: undefined }))
  }
  function complain(found: SignupFieldErrors) {
    setErrors(found)
    const first = FIELDS.find((name) => found[name])
    if (first) focusOn(first)
    return Boolean(first)
  }
  function turnTo(next: typeof mode, focus: string) {
    setMode(next)
    setErrors({})
    setProblem('')
    setNote('')
    setValues((old) => ({ ...old, password: '' }))
    focusOn(focus)
  }

  async function google() {
    if (busy) return
    setBusy('google')
    setProblem('')
    if (isNew) captureEvent('signup_started', { method: 'google', product: 'banner' }, { sendInstantly: true })
    stashPostHogIdentity()
    try {
      await signIn('google', { callbackUrl: googleReturn })
    } catch (error) {
      captureException(error, { context: 'google_signup' })
      setProblem(TRY_AGAIN)
      setBusy(null)
    }
  }

  const enter = () => signIn('credentials', { email: values.email, password: values.password, redirect: false })

  /** True when they are signed in. */
  async function makeAccount(): Promise<boolean> {
    captureEvent('signup_started', { method: 'credentials', product: 'banner' }, { sendInstantly: true })
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getPostHogRequestHeaders() },
      body: JSON.stringify({ name: values.name, email: values.email, password: values.password }),
    })
    const answer = await response.json().catch(() => ({}))
    if (response.ok) {
      // Only the id: what they typed stays out of analytics.
      if (answer.user?.id) identifyUser(answer.user.id)
      if ((await enter())?.ok) return true
      turnTo('signin', 'password')
      setNote('Your account is ready. Sign in to go on.')
    } else if (answer.error === EMAIL_TAKEN) {
      turnTo('known', 'password')
    } else {
      setProblem(response.status < 500 && answer.error ? answer.error : TRY_AGAIN)
    }
    return false
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setProblem('')
    setNote('')
    const found = getSignupFieldErrors(values)
    if (isNew ? complain(found) : complain({ email: found.email, password: values.password ? undefined : 'Enter your password' })) return
    setBusy('form')
    stashPostHogIdentity()
    try {
      if (isNew) {
        if (await makeAccount()) return onSignedIn()
      } else {
        const answer = await enter()
        if (answer?.ok) return onSignedIn()
        setProblem(signInErrorText(answer?.error ?? ''))
        focusOn('password')
      }
    } catch (error) {
      captureException(error, { context: isNew ? 'credentials_signup' : 'credentials_signin' })
      setProblem(TRY_AGAIN)
    }
    setBusy(null)
  }

  /** The link opens in another tab; this one stays, with the plan they picked. */
  async function forgot() {
    if (busy) return
    setProblem('')
    setNote('')
    if (complain({ email: getSignupFieldErrors(values).email })) return
    setBusy('reset')
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: values.email }),
      })
      if (response.ok) setNote('If this email has an account, a link is on its way. Choose a new password there, then type it here.')
      else setProblem(response.status === 429 ? 'Too many requests. Please try again later.' : TRY_AGAIN)
    } catch {
      setProblem(TRY_AGAIN)
    }
    setBusy(null)
  }

  return (
    // Recordings and click tracking leave this alone.
    <div className="ph-no-capture sentry-block mt-5">
      <Button type="button" variant="outline" size="lg" className="w-full gap-3" aria-disabled={busy !== null} onClick={google}>
        <GoogleMark />{busy === 'google' ? 'Opening Google' : 'Continue with Google'}
      </Button>
      <p className="my-4 flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</p>

      <form ref={form} method="post" onSubmit={submit} noValidate aria-label={isNew ? 'Make an account' : 'Sign in'} className="grid gap-4">
        {mode === 'known' ? <p role="status" className="font-medium">You already have an account. Enter its password.</p> : null}
        {isNew ? <Field name="name" label="Name" autoComplete="name" value={values.name} error={errors.name} onChange={(e) => set({ name: e.target.value }, 'name')} /> : null}
        <Field name="email" label="Email" type="email" autoComplete={isNew ? 'email' : 'username'} autoCapitalize="none" spellCheck={false} value={values.email} error={errors.email} onChange={(e) => set({ email: e.target.value }, 'email')} />
        <Password isNew={isNew} value={values.password} error={errors.password} onChange={(password) => set({ password }, 'password')} />
        {isNew ? (
          <div>
            <div className="flex items-start gap-3">
              <Checkbox id="buy-terms" checked={values.agreeToTerms} onCheckedChange={(on) => set({ agreeToTerms: on === true }, 'terms')} aria-invalid={errors.terms ? true : undefined} aria-describedby={errors.terms ? 'buy-terms-error' : undefined} className="mt-px size-5 border-muted-foreground/60" />
              <Label htmlFor="buy-terms" className="cursor-pointer text-sm font-normal leading-snug text-muted-foreground">
                I agree to the <a href="/terms" target="_blank" className={underlined}>Terms of Service</a> and <a href="/privacy-policy" target="_blank" className={underlined}>Privacy Policy</a>
              </Label>
            </div>
            <Problem id="buy-terms-error" text={errors.terms} />
          </div>
        ) : (
          <button type="button" onClick={forgot} className={cn('-my-2 min-h-10 justify-self-start text-sm', underlined)}>{busy === 'reset' ? 'Sending' : 'Forgot password?'}</button>
        )}
        <p role="alert" className="text-pretty text-sm font-medium text-destructive empty:hidden dark:text-red-400">{problem}</p>
        <p role="status" className="text-pretty text-sm font-medium empty:hidden">{note}</p>
        <Button type="submit" size="lg" className="w-full" aria-disabled={busy !== null}>{busy === 'form' ? 'One moment' : 'Continue to payment'}</Button>
      </form>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        {isNew ? 'Have an account?' : 'New here?'}{' '}
        <button type="button" disabled={busy !== null} onClick={() => (isNew ? turnTo('signin', values.email ? 'password' : 'email') : turnTo('new', 'name'))} className={cn('min-h-11 px-1', underlined)}>{isNew ? 'Sign in' : 'Make an account'}</button>
      </p>
    </div>
  )
}

const box = 'h-11 border-muted-foreground/60 bg-background text-base aria-[invalid=true]:border-destructive'

function Problem({ id, text }: { id: string; text?: string }) {
  return text ? <p id={id} className="mt-1.5 text-sm text-destructive dark:text-red-400">{text}</p> : null
}

function Field({ name, label, error, ...input }: { name: string; label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <Label htmlFor={`buy-${name}`} className="mb-2 block">{label}</Label>
      <Input id={`buy-${name}`} name={name} required aria-invalid={error ? true : undefined} aria-describedby={error ? `buy-${name}-error` : undefined} className={box} {...input} />
      <Problem id={`buy-${name}-error`} text={error} />
    </div>
  )
}

function Password({ isNew, value, error, onChange }: { isNew: boolean; value: string; error?: string; onChange: (value: string) => void }) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye
  const rules = getPasswordRuleStates(value)
  return (
    <div>
      <Label htmlFor="buy-password" className="mb-2 block">Password</Label>
      <div className="relative">
        <Input
          id="buy-password" name="password" type={visible ? 'text' : 'password'} required value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={isNew ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          aria-invalid={error ? true : undefined} aria-describedby={cn(error && 'buy-password-error', isNew && 'buy-password-rules') || undefined} className={cn(box, 'pr-12')}
        />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <Problem id="buy-password-error" text={error} />
      {isNew ? (
        <ul id="buy-password-rules" className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {rules.map(({ id, label, met }) => <li key={id} className={met ? 'text-primary' : undefined}><span aria-hidden="true">{met ? '✓' : '○'}</span> {label}</li>)}
        </ul>
      ) : null}
    </div>
  )
}

const GoogleMark = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
)
