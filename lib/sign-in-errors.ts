/** What to say when signing in with a password didn't work. Used by the sign-in page and by the steps for buying a plan. */
export function signInErrorText(code: string): string {
  if (code === 'CredentialsSignin') {
    return 'Invalid email or password. If you have used "Sign in with Google" before, use it again, or choose "Forgot password?" to set a new password.'
  }
  if (code === 'TooManyAttempts') {
    return 'Too many sign-in attempts. To get in now, sign in with Google or choose "Forgot password?". Or try again in an hour.'
  }
  return 'An error occurred during sign in. Please try again.'
}
