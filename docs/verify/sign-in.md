# Sign-in

## What exists
- `/auth/signin`: Google, or email and password. `lib/auth.ts` holds both, plus what a session carries.
- **Proven email** (`lib/account-proof.ts`): `User.emailVerified` is set by a Google sign-in and by a used password reset link. Signing up with a password or accepting a team invite does not set it.
- **First Google sign-in on an account whose email was never proven**: the password, the sessions and the API keys from before stop working. Account, plan, workspaces and banners stay. It happens once: a password set later through "Forgot password" stays.
- **Sessions follow the password**: each one carries a mark of it (`passwordMark`). When the password changes, every older session gets no session back on its next request.
- **Limits on password tries** (`lib/sign-in-limit.ts`), counted in Postgres: 50 per address in 15 minutes, 10 per account and address in 15 minutes, 100 per account in an hour. A browser that has signed in to the account before has a limit of its own (20 in 15 minutes), so strangers can't use up a customer's tries. Google is never limited, and a password reset makes the browser a known one.
- Tests: `npx vitest run lib/sign-in app/api/auth`

## How a user gets there
"Sign in" in the site header, or any `/dashboard` page while signed out.

## How to drive it
Use a local copy of the database, never the live one.
1. Sign in with a password in two browsers. Reset the password in one. The other goes to the sign-in page on its next page load.
2. Type a wrong password 10 times in a private window. The 11th says "Too many sign-in attempts", even with the right password. A browser that signed in before still gets in.
3. Google on localhost needs its own Google settings. Without them, call `authOptions.callbacks.signIn` with `account: { provider: 'google' }` and `profile: { email_verified: true }`, then check the row and an older session.

## What usually lies
- `/dashboard` only checks that a session cookie exists. The page loads, and then its first call finds no session.
- The live `check_rate_limit` counts one window at a time; the newest one in `supabase/migrations` also looks at the window before. The limits have to work with both.
- If the database can't answer, sessions stay valid and the limits let people through. That is on purpose: an outage must not sign everybody out.
- A made-up session cookie needs `passwordMark`, or it counts as signed out.
