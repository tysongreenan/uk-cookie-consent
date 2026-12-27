# Deleting an account

## What exists
- Settings has a Danger Zone where someone can delete their own account. It calls `DELETE /api/user/delete`, which runs `lib/delete-account.ts`.
- Order: look everything up, stop if other people are still in a workspace they own, cancel the plan they pay for, delete the banners, delete the account. Each step has to work before the next one starts.
- Only the plan on the person's own row (`User.stripeSubscriptionId`) is cancelled. A teammate's session shows the workspace owner's plan, so the session is never used for this.
- The plan ends right away. Nothing is refunded.
- Lifetime plans and plans set up by hand have no subscription id, so Stripe isn't called.
- The saved copies of the deleted banners are cleared from Vercel's cache.
- Tests: `npx vitest run lib/delete-account app/api/user/delete`

## How a user gets there
Dashboard, Settings, scroll to Danger Zone, type DELETE, Delete Account, then "Yes, delete my account".

## How to drive it
Never with a real account or a real plan. Use a local database and a fake Stripe that records its calls.
1. Someone who pays and works alone: Stripe gets one look-up and one cancel with no options, then the account and banners are gone and they land on the home page.
2. An owner with someone else in the workspace: a message says to remove them in Team Settings first. Nothing changes and Stripe isn't called.
3. A teammate: their account goes, Stripe isn't called, and the owner's account, banners and plan stay.
4. Stripe refuses or never answers: a message says nothing was deleted, and the account and banners are still there.
5. A lifetime plan: the account goes and Stripe isn't called.

## What usually lies
- Stripe's library sends its request after the secure handshake. A fake on plain http has to send that signal itself, or every call hangs.
- A plan id stays on the row after the plan ends. Stripe refuses to cancel it twice, so the look-up comes first.
- Cache clearing only runs on Vercel, so locally it does nothing.
- `app/api/**` is stopped after 30 seconds on Vercel but not locally. With Stripe not answering, check the time as well as the message.
