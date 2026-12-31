# Verify map

How to prove a change works in the running app. One feature file per area; the map grows one change at a time.

## Start the app
- `PORT=3047 npx next dev -p 3047` from the checkout you changed. Check the terminal path, so you are not looking at another worktree's server.
- URL: http://localhost:3047
- `.env.local` must exist (symlinked in agent worktrees).
- Every page loads cookie-banner.ca's own live banner, on localhost too. In an automated browser, block every host except localhost, so tests never add to live numbers. It also gets rid of the banner that covers the lower buttons.

## Sign in locally
- Real account: /auth/signin with email and password, or Google.
- Layout checks without an account: forge a NextAuth JWT with `next-auth/jwt` `encode` and `NEXTAUTH_SECRET` from `.env.local`. Set it as cookie `__Secure-next-auth.session-token` with `secure: true`, because NEXTAUTH_URL is https. The token needs `iat` and `passwordMark` (any text will do when the user isn't in the database). A fake user has no banners, so saving returns 500, and /dashboard redirects to /dashboard/builder.

## Feature files
- [ui-shell-and-builder.md](ui-shell-and-builder.md): marketing pages, auth pages, public and dashboard banner builder, dashboard pages, docs (Dec 2026 teal redesign).
- [accessibility-menu.md](accessibility-menu.md): the visitor Accessibility Menu widget (Stop Animations, text size, page-to-page behaviour).
- [free-view-counting.md](free-view-counting.md): monthly banner view counts for free accounts (counting only).
- [public-scripts.md](public-scripts.md): the two scripts customer sites load (banner.js, a11y.js) and keeping their database reads out of the paid cache.
- [account-deletion.md](account-deletion.md): deleting an account from Settings, including cancelling the plan first.
- [sign-in.md](sign-in.md): password and Google sign-in, limits on tries, and what ends a session.
- [password-reset.md](password-reset.md): Forgot password, the reset page, and keeping reset links away from trackers.
- [data-requests.md](data-requests.md): reports for visitors who ask what is stored about them, and the evidence for chargebacks.
- [scheduled-jobs.md](scheduled-jobs.md): the jobs Vercel runs on a schedule, such as the daily clean-up of the rate limit counters.
- [team-roles.md](team-roles.md): what owners, admins, editors and viewers can do with a workspace's banners and policies.
- [hosted-policies.md](hosted-policies.md): the privacy policy pages we host for customers, and which HTML they may contain.
- [plans-and-usage.md](plans-and-usage.md): the new plans, view limits, top-ups, the usage page and the switch that turns them on.
- [consent-and-trackers.md](consent-and-trackers.md): our own site's analytics, which wait for the visitor to accept.
- [error-reports.md](error-reports.md): what an error report holds, and how to look at one locally.
