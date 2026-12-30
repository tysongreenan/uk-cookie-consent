# Password reset

## What exists
- "Forgot password" (`app/auth/forgot-password`): emails a link that lasts an hour. It also gives people who only use Google a password.
- The reset page (`app/auth/reset-password`): takes the link and sets the new password.
- `lib/reset-token.ts`: the database only keeps a hash of the code in the link. Links emailed before that change are stored as they are and work until their hour is up.
- Using a link signs out every session on the account, proves the email address and, if it was never proven before and the account had a password, switches off its API keys. See [sign-in.md](sign-in.md).
- `lib/reset-link.ts`: the first script in `<head>`. It takes the code and email out of the address before any tracker reads it, and keeps them for this tab only.

## How a user gets there
- "Forgot password?" on `/auth/signin`, then the button in the email.

## How to drive it
- Open `/auth/reset-password?token=x&email=sam%40example.test`. The address bar must show only `/auth/reset-password`, and the form must still show.
- Refresh: the form is still there. After "Password updated", a refresh says "Invalid reset link".
- Fill `#password` and `#confirm-password`, then the "Reset password" button.
- `User.resetToken` starts with `sha256:`, and the code from the link is not in it. Using the link again says "Invalid or expired reset link".
- Sign in somewhere else first: after the reset, that browser is on the sign-in page after its next page load.
- With analytics cookies accepted, look through the network calls to Google and PostHog. None may have the code or the email. PostHog doesn't start on a page opened from a link; after a refresh it does.

## What usually lies
- API keys keep working after a normal reset. Only the first proof of the address switches them off.
- PostHog sends nothing from a headless browser: hide `HeadlessChrome` in the user agent and in `navigator.userAgentData`. Its bodies are zipped, so unzip them inside the page before searching.
- The browser's own load timing (`performance.getEntriesByType('navigation')[0].name`) keeps the full link after the address is cleaned. PostHog's recorder and page speed events read it.
- PostHog's recorder only loads when calls to `us-assets.i.posthog.com` go through, and only sends after the mouse moves. Let those through and wait about 10 seconds.
- `/auth/signin?token=x` does reach the trackers. Use it to prove your search works.
- With site storage blocked, the link works once; a refresh says "Invalid reset link".
