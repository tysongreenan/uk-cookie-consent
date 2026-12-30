# Plans, limits and usage

## What exists
All of it is off until `NEW_PRICING_FROM` holds a date that has arrived (`lib/plan-settings.ts`). While it is off, every page and script must be the same as before.
- Prices, monthly views, top-up sizes and what happens over the limit: `lib/plan-settings.ts`, nowhere else.
- `/pricing`: plan cards, a traffic check that looks a domain up in our own list (`data/busy-sites.bin`), a comparison table.
- The cards (`components/pricing/plan-cards.tsx`) are the same on `/pricing`, the homepage and `/upgrade`: price and views, button, a thin line, then what the plan does (`PLAN_POINTS` in `lib/plan-copy.ts`). `BUTTON_AT` moves the button to the bottom.
- `/upgrade`, `/upgrade/success`, `/dashboard/usage`, the billing card in Settings, and a notice on the dashboard when views run low.
- `/api/upgrade/checkout` opens Stripe for a plan or for top-ups. It refuses to sell when Stripe's price and the settings differ. `/api/stripe/webhook` hands out what was bought.
- `/api/cron/plan-usage`, hourly: adds up views, uses top-ups, sends the emails, and sets the day a free banner stops.
- `banner.js` sends a one-line script instead of the banner for a stopped account. The Accessibility Menu still loads.
- Free and Starter views go into `banner_stats` once the switch is on, and into `free_view_counts` while it is off. Never both.
- Old and new wording on public pages sit next to each other: `byPricing(today, new)` in `lib/pricing-words.ts`.

## How a user gets there
- Signed out: Pricing in the header, the homepage pricing section, links from compare and integration pages.
- Signed in: Usage in the dashboard menu, the dashboard notice, Settings then Billing, and the upgrade prompts on features a plan doesn't have.

## How to drive it
1. `node scripts/pricing-demo.mjs`, then open http://localhost:4048. It lists made-up accounts, one per state, with the new pricing on. Database, Stripe and email are pretend, and it refuses to start next to an env file.
2. Pick an account and open `/dashboard/usage` and `/upgrade`. Press a buy button, pay on the pretend page, and check that the success page, the usage page and the plan in Settings all show it. A restart undoes purchases.
3. Cancelling: as "Pro, four banners", open Settings, Billing, then the billing page, and cancel. The usage page, Settings and the upgrade page name the day the plan ends. "End it today" ends it at once: the usage page then warns about the smaller limit next month. Someone who owns Pro for life has no limit on any yearly plan and is never offered top-ups.
4. A stopped account: request its `banner.js`. It holds no banner. Add views, request it again: the banner is back.
5. The switch off: run a normal build without `NEW_PRICING_FROM`. `/dashboard/usage` and `/api/account/usage` answer 404, and `banner.js` is byte for byte what it was.
6. Tests: `npx vitest run lib/plan lib/usage lib/pricing-words.test.ts lib/visitor-payloads.test.ts app/api/stripe app/api/v1`. `lib/plan-usage.db.test.ts` starts a throwaway Postgres and is skipped when `initdb` is missing: check that it ran.

## What usually lies
- A true flag in `lib/plan-restrictions.ts` only says a plan allows a feature, not that it works. Data requests can't find anyone by name or email, and policy version history is saved but has no page. Check a feature before putting it on a card.
- The switch is read at build time for browser code. Changing it needs a new deployment.
- The demo's Stripe is pretend. Only a run against Stripe's test mode proves prices, portal settings and webhook events.
- A plan change can take 5 minutes to reach the counting endpoint, because plans are remembered that long. Views still land in the same daily totals, so nothing is counted twice.
- The CDN keeps a stopped script for up to 5 minutes and browsers for up to 10. A top-up clears the CDN copy only.
- `subscriptionStatus` is `ending` from the moment a plan is cancelled until it ends. It is written when Stripe sends an event, so a plan cancelled before this shipped shows it only after its next event.
- Existing accounts get notice before a limit applies to them, so an old account over its limit is not stopped on day one.
