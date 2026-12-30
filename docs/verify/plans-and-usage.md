# Plans, limits and usage

## What exists
All of it is off until `NEW_PRICING_FROM` holds a date that has arrived (`lib/plan-settings.ts`). While it is off, every page and script must be the same as before.
- Prices, monthly views, top-up sizes and what happens over the limit: `lib/plan-settings.ts`, nowhere else.
- `/pricing`: plan cards, a traffic check that looks a domain up in our own list (`data/busy-sites.bin`), a comparison table.
- The traffic check always names a plan, as a guess: `lib/traffic-estimate.ts`, with the sources and sums in `docs/traffic-estimate.md`. Try `https://www.gymshark.com/` (Business, 6 million), a made-up name (Free) and `name.myshopify.com` (Free, not Shopify's size). The answer has its own space above the cards, so nothing may move when it appears.
- The cards (`components/pricing/plan-cards.tsx`) are the same on `/pricing`, the homepage and `/upgrade`: price, views a month, button, a thin line, then three features at most (`PLAN_POINTS` in `lib/plan-copy.ts`). The year's total, the $5 pack and what running out means are behind the info icon, in the table and in the questions. `BUTTON_AT` moves the button to the bottom.
- `/upgrade`, `/upgrade/success`, `/dashboard/usage`, the billing card in Settings, and a notice on the dashboard when views run low.
- `/api/upgrade/checkout` opens Stripe for a plan or for top-ups. It refuses to sell when Stripe's price and the settings differ. `/api/stripe/webhook` hands out what was bought.
- Free counts by the calendar month. Paid plans have one total for their own billing year, 12 times the monthly number (`includedViews`), and no monthly limit. `periodFor` in `lib/usage-math.ts` says which month or year a day is in, from one date (`view_accounts.year_anchor`), so a renewal needs no message from Stripe.
- Moving to another plan partway adds or takes the difference for the days left, today included. The page shows it with `moveUp` in `lib/usage-math.ts`, the database does it in `move_view_plan`. They have to stay the same sum; `lib/plan-usage.db.test.ts` compares them.
- `lib/plan-moves.ts`: what buying, moving and ending do to someone's views. The webhook calls it before it changes the plan.
- `view_days` keeps one row per account per finished day, so a year is a few hundred rows to add up. Nothing deletes them, or `banner_stats`.
- `/api/cron/plan-usage`, hourly: adds up views, uses top-ups, sends the emails, and sets the day a free banner stops.
- A paid year that is used up never stops the banner. They get one email with one button, then a short reminder every 30 days until they add views or the year starts again.
- That button opens `/dashboard/usage?add=1`, which goes straight to the payment page for one $5 pack. The Balance card on the usage page has the same button.
- `note_view_year` saves the day Stripe's billing year starts. When that day is up to 31 days off from what we used so far, the year's row moves along, so nothing is counted twice.
- Someone from before the new pricing who picks Starter has a limit from that day (`view_accounts.starter_from`), only while on Starter. Back on Pro they keep the time without a limit they had.
- `banner.js` sends a one-line script instead of the banner for a stopped account. The Accessibility Menu still loads.
- Free and Starter views go into `banner_stats` once the switch is on, and into `free_view_counts` while it is off. Never both.
- Old and new wording on public pages sit next to each other: `byPricing(today, new)` in `lib/pricing-words.ts`.

## How a user gets there
- Signed out: Pricing in the header, the homepage pricing section, links from compare and integration pages.
- Signed in: Usage in the dashboard menu, the dashboard notice, Settings then Billing, and the upgrade prompts on features a plan doesn't have.

## How to drive it
1. `node scripts/pricing-demo.mjs`, then open http://localhost:4048. It lists made-up accounts, one per state, with the new pricing on. The yearly ones: a busy month but fine for the year, near the total, over it, and moved up partway. Database, Stripe and email are pretend, and it refuses to start next to an env file.
2. Pick an account and open `/dashboard/usage` and `/upgrade`. Press a buy button, pay on the pretend page, and check that the success page, the usage page and the plan in Settings all show it. A restart undoes purchases.
3. Cancelling: as "Pro, four banners", open Settings, Billing, then the billing page, and cancel. The usage page, Settings and the upgrade page name the day the plan ends. "End it today" ends it at once: the account is on Free and counts from that day. Someone who owns Pro for life has no limit on any yearly plan and is never offered top-ups.
4. A stopped account: request its `banner.js`. It holds no banner. Add views, request it again: the banner is back.
5. The switch off: run a normal build without `NEW_PRICING_FROM`. `/dashboard/usage` and `/api/account/usage` answer 404, and `banner.js` is byte for byte what it was.
6. Tests: `npx vitest run lib/plan lib/usage- lib/pricing-words.test.ts lib/visitor-payloads.test.ts app/api/stripe app/api/v1`. `lib/plan-usage.db.test.ts` starts a throwaway Postgres and is skipped when `initdb` is missing: check that it ran.

## What usually lies
- A paid customer's plan has to be changed in Stripe. Changing `planTier` by hand in the database leaves this year's total as it was.
- The demo and the webhook tests use `scripts/pricing-demo-functions.mjs` in place of the SQL functions. A test runs the same steps through both and compares. Change one, change the other.
- Paid plans are looked at once a UTC day, also without any views, Free every hour. A paid account that goes over hears about it the next day at the latest.
- A true flag in `lib/plan-restrictions.ts` only says a plan allows a feature, not that it works. Data requests can't find anyone by name or email, and policy version history is saved but has no page. Check a feature before putting it on a card.
- The switch is read at build time for browser code. Changing it needs a new deployment.
- Moving up gives the views when the plan changes, not when it is paid. The Stripe portal has to charge the difference right away and move people down at the end of the period.
- The last count of a year or month that is over never takes from the balance.
- The demo's Stripe is pretend. Only a run against Stripe's test mode proves prices, portal settings and webhook events.
- A plan change can take 5 minutes to reach the counting endpoint, because plans are remembered that long. Views still land in the same daily totals, so nothing is counted twice.
- The CDN keeps a stopped script for up to 5 minutes and browsers for up to 10. A top-up clears the CDN copy only.
- `subscriptionStatus` is `ending` from the moment a plan is cancelled until it ends. It is written when Stripe sends an event, so a plan cancelled before this shipped shows it only after its next event.
- Existing accounts get notice before a limit applies to them, so an old account over its limit is not stopped on day one.
