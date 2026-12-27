# Deleting an account

## What exists
- Settings has a Danger Zone where someone can delete their own account. It calls `DELETE /api/user/delete`, which runs `lib/delete-account.ts`.
- Order: look everything up, stop if someone else would lose something, cancel the plan they pay for, delete the banners, delete the account. Each step has to work before the next one starts.
- It stops with a message, and nothing has changed, when:
  - other people are still in a workspace they own, because the workspace goes with its owner;
  - they have banners and are in a workspace someone else owns, because banners belong to whoever made them and would vanish from the owner's websites;
  - they paid for a yearly plan but their row has no subscription id, so support has to cancel it.
- Only the plan on the person's own row (`User.stripeSubscriptionId`) is cancelled. A teammate's session shows the workspace owner's plan, so the session is never used for this.
- The plan ends right away. Nothing is refunded, and the page says so.
- The plan is cancelled first and only looked up when that fails: if it had already ended, the delete carries on. Never more than two calls to Stripe.
- Lifetime plans and plans set up by hand have no subscription id, so Stripe isn't called.
- Pressing delete again after a failure picks up where it stopped. An account that is already gone gets the normal success answer.
- The saved copies of the deleted banners are cleared from Vercel's cache.
- Tests: `npx vitest run lib/delete-account app/api/user/delete`

## How a user gets there
Dashboard, Settings, scroll to Danger Zone, type DELETE, Delete Account, then "Yes, delete my account".

## How to drive it
Never with a real account or a real plan. Use a local database and a fake Stripe that records its calls.
1. Someone who pays and works alone: Stripe gets one cancel with no options and no look-up, then the account and banners are gone and they land on the home page.
2. An owner with someone else in the workspace: a message says to remove them in Team Settings first. Nothing changes and Stripe isn't called.
3. A teammate with banners: a message says to check with the owner first. Nothing changes. Once those banners are deleted their account goes, Stripe isn't called, and the owner's account, banners and plan stay.
4. Stripe refuses or never answers: one cancel, one look-up, then a message says nothing was deleted. The account and banners are still there.
5. The cancel works but its answer gets lost: the look-up says it ended, and the account goes.
6. A lifetime plan: the account goes and Stripe isn't called.
7. A yearly plan with a `Payment` row but no subscription id: a message says to email support. Nothing changes.
8. The last step fails: the message says what did happen (plan cancelled, banners deleted). Press again once it works, and the account goes.
9. No answer at all (stop the server halfway): the message says we can't tell.

## What usually lies
- Stripe's library sends its request after the secure handshake. A fake on plain http has to send that signal itself, or every call hangs.
- A plan id stays on the row after the plan ends, and Stripe refuses to cancel it twice. So a refused cancel doesn't mean the plan is still running.
- Deleting an account blanks `TeamMember.invited_by` for everyone that person invited. A database trigger runs on that and can fail, which would leave the account behind with its plan and banners gone. The code blanks it first, while stopping costs nothing. Their own row points at themselves, so that one is deleted just before the account instead. Test both with a trigger that fails: which of the two a database does first depends on how it was set up.
- The route needs `SUPABASE_SERVICE_ROLE_KEY`. The public key sees no rows, which would look like an account that is already gone.
- Cache clearing only runs on Vercel, so locally it does nothing.
- `app/api/**` is stopped after 30 seconds on Vercel but not locally. With Stripe not answering, check the time as well as the message.
