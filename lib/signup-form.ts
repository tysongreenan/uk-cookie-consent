import { safeReturnPath } from '@/lib/safe-return-path'
import { validatePassword } from '@/lib/sanitize'

export type SignupFormInput = {
  name: string
  email: string
  password: string
  agreeToTerms: boolean
}

export type SignupFieldErrors = {
  name?: string
  email?: string
  password?: string
  terms?: string
}

/** What the register route answers for an email that has an account. The steps for buying a plan ask for its password then. */
export const EMAIL_TAKEN = 'User with this email already exists. Try signing in instead.'

export const PASSWORD_RULES = [
  { id: 'length', label: '8+ characters', test: (password: string) => password.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (password: string) => /[A-Z]/.test(password) },
  { id: 'lower', label: 'One lowercase letter', test: (password: string) => /[a-z]/.test(password) },
  { id: 'number', label: 'One number', test: (password: string) => /\d/.test(password) },
] as const

export function getPasswordRuleStates(password: string) {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(password),
  }))
}

export function getSignupFieldErrors(input: SignupFormInput): SignupFieldErrors {
  const errors: SignupFieldErrors = {}
  if (!input.name.trim()) {
    errors.name = 'Enter your name'
  }
  if (!input.email.trim()) {
    errors.email = 'Enter your email'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address'
  }
  const passwordValidation = validatePassword(input.password)
  if (!passwordValidation.valid) {
    errors.password = passwordValidation.errors[0] || 'Please choose a stronger password'
  }
  if (!input.agreeToTerms) {
    errors.terms = 'Please agree to the Terms of Service and Privacy Policy'
  }
  return errors
}

export function isSignupFormValid(input: SignupFormInput): boolean {
  return Object.keys(getSignupFieldErrors(input)).length === 0
}

export const DEFAULT_SIGNUP_CALLBACK = '/dashboard/builder'

/** Relative-path callback only. Cookie-banner signups land in the builder. */
export function resolveSignupCallbackUrl(raw: string | null | undefined): string {
  return safeReturnPath(raw, DEFAULT_SIGNUP_CALLBACK)
}
