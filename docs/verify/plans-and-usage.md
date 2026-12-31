# Plans, limits and usage

## What exists
All of it is off until `NEW_PRICING_FROM` holds a date that has arrived (`lib/plan-settings.ts`). While it is off, every page and script must be the same as before.
- Prices, monthly views, top-up sizes and what happens over the limit: `lib/plan-settings.ts`, nowhere else.
- `/pricing`: plan cards, a traffic check that looks a domain up in our own list (`data/busy-sites.bin`), a "Compare plans" table (rows in `compareGroups`, `lib/plan-copy.ts`). Its buttons and the Business size follow the cards. Under 768px you pick one plan to look at. `/upgrade` shows the same table with that account's buttons and prices.
- The traffic check always names a plan, as a guess: `lib/traffic-estimate.ts`, with the sources and sums in `docs/traffic-estimate.md`. Try `https://www.gymshark.com/` (Business, 6 million), a made-up name (Free) and `name.myshopify.com` (Free, not Shopify's size). The answer has its own space above the cards, so nothing may move when it appears.
- The cards (`components/pricing/plan-cards.tsx`) are the same on `/pricing`, the homepage and `/upgrade`: price, views a month, button, a thin line, then four features at most, each with its own icon (`PLAN_POINTS` in `lib/plan-copy.ts`). Business shows both sizes, also to someone who owns Pro for life. The year's total, the $5 pack and what running out means are behind the info icon, in the table and in the questions. `BUTTON_AT` moves the button to the bottom.
- Accept and decline totals per month, on `/dashboard/analytics`: all Starter gets there, and the last card on Pro's statistics. `/api/account/choices` adds up `banner_stats`, for the owner and admins only. The full statistics and their API stay Pro (`hasInternalAnalytics`).
- Consent logs as a CSV file on `/dashboard/consent-logs`, for Business (`hasConsentExport`), owner and admins only. `lib/consent-export.ts` reads 1,000 records at a time and each page starts where the last one ended, so the 200th is as cheap as the first. A file stops at 250,000 records or 4 minutes; its last line and the page both say so. It has what the page shows, never the visitor code.
- The monthly report (`lib/monthly-report.ts`, words in `lib/plan-emails.ts`), Business only (`hasMonthlyReport`), lifetime owners too: views, share who accepted, the change, the year's total, five banners at most. The hourly job sends it from the 1st, 13:00 UTC, and tries again until the 7th. Once per account per month (`plan_notices`, kind `report`). No views is one email, not one every month. Bought this month: the first one comes next month. Moved up from Pro this month: last month's comes right away, in the first week.
- Turning it off: the link in the email goes to `/monthly-report`, signed, no sign-in, and only its button (a POST) does it. Mail programs' own Unsubscribe button posts to `/api/monthly-report/off`. Also a switch in Settings. `view_accounts.monthly_report_off_at` stays when the plan changes.
- `/upgrade`, `/upgrade/success`, `/dashboard/usage`, `/dashboard/billing`, and a notice on the dashboard when views run low.
- `/dashboard/billing` (`components/usage/billing-view.tsx`, words in `lib/billing-copy.ts`): plan, price, next charge, card, views, cancel and receipts, each with the one button that changes it. It replaces the billing card in Settings; `/dashboard/settings#billing` goes there. With the switch off it is a 404 and Settings is as before.
- `/api/account/billing` reads all that from Stripe each time (`lib/billing.ts`) and starts the steps. Only the account owner: a workspace admin or editor gets 403, and `/api/account/usage` leaves payments out for them. Whose billing it is never comes from the browser.
- Changing the card, cancelling and changing plans open one step of Stripe's billing page and come back with `?done=`. The page says it was done only once Stripe agrees. `mustAllow` in `lib/stripe-portal.ts` refuses to open a step while Stripe's portal settings would do something else than the page promised.
- Stripe's card step changes the customer's default card. The plan has its own, which goes first, so on the way back `card-used` puts the new one on the plan too.
- Moving down and yearly to monthly wait for the end of the paid period, as a schedule at Stripe. While one waits, the plan can't be changed or cancelled; "Stay on ..." calls it off. An open bill has to be paid before cancelling, because Stripe goes on trying the card for it. A discounted year can't become a month.
- Buying a plan is one set of steps (`components/pricing/buy-flow.tsx`): monthly or yearly, then an account if there is none (`account-step.tsx`), then Stripe's page. "Get Pro" on `/pricing` and the homepage opens them in a pop-up (`buy-dialog.tsx`); the same link in a new tab, an email or on `/upgrade` is the page `/upgrade?plan=X`. Who may buy what, the addresses and the saving in percent are in `lib/buy-flow.ts`. It has to agree with `openCheckout`, which has the last word.
- Yearly is picked at first, because the cards show the yearly price. The pick is in the address (`buy` and `period` on `/pricing`, `plan` and `period` on `/upgrade`), so a reload keeps it. `checkout=1` goes straight on after signing in, `back=1` says nothing was charged.
- The account step uses the register route and the rules in `lib/signup-form.ts`. An email that has an account gets the password step there. "Forgot password?" sends the link and stays open, so the plan is kept in that tab; the tab the link opens doesn't know about it.
- `/auth/signup` names the plan and price when it is reached while buying, only with the switch on.
- `/api/upgrade/checkout` opens Stripe for a plan or for top-ups. It refuses to sell when Stripe's price and the settings differ. `/api/stripe/webhook` hands out what was bought.
- Free counts by the calendar month. Paid plans have one total for their own billing year, 12 times the monthly number (`includedViews`), and no monthly limit. `periodFor` in `lib/usage-math.ts` says which month or year a day is in, from one date (`view_accounts.year_anchor`), so a renewal needs no message from Stripe.
- Paid plans are also sold by the month (`BillingPeriod` in `lib/plan-settings.ts`): the same features and views a month, but per Stripe billing month, and nothing carries over. `User.billingCycle` is `monthly`, anything else is yearly. `view_periods.kind` says `year` for a paid month too; `ends_on` gives the length. Its 80% and 100% emails go out at most once in 90 days each, the dashboard shows both every month.
- Monthly to yearly starts a new year that day, once the bill is paid. Yearly to monthly is on the billing page and waits for the end of the year. The $49 lifetime price is yearly only.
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

- One word everywhere for what $5 buys: "extra views". The code still says top-up. The features are called consent logs and analytics.

- "Still have a question?" under the questions on `/pricing` (`components/pricing/support-form.tsx`) posts to `/api/support`, which mails our support address and nobody else, with the visitor as reply-to. Five an hour per visitor, 100 a day in all. Nothing is stored or logged, and the error tracker is told to skip it (`sentry.server.config.ts`), and it never says "sent" unless the mail went. Off with the switch. The rules are in `lib/support-message.ts`.

## How a user gets there
- Signed out: Pricing in the header, the homepage pricing section, links from compare and integration pages.
- Signed in: Usage in the dashboard menu, Billing in the same menu and in the account menu, the dashboard notice, and the upgrade prompts on features a plan doesn't have.

## How to drive it
1. `node scripts/pricing-demo.mjs`, then open http://localhost:4048. It lists made-up accounts, one per state, with the new pricing on. The yearly ones: a busy month but fine for the year, near the total, over it, and moved up partway. Database, Stripe and email are pretend, and it refuses to start next to an env file.
2. Pick an account and open `/dashboard/usage` and `/upgrade`. Press a buy button, pay on the pretend page, and check that the success page, the usage page and Billing all show it. A restart undoes purchases.
3. Cancelling: as "Pro, four banners", open Billing, press "Cancel plan" and confirm on the pretend page. Billing, the usage page and the upgrade page name the day the plan ends, and "Keep my plan" undoes it. "End it today" on http://localhost:4048/portal?customer=cus_demo10 (the number of the account) ends it at once: the account is on Free and counts from that day. Someone who owns Pro for life has no limit on any yearly plan and is never offered top-ups.
4. A stopped account: request its `banner.js`. It holds no banner. Add views, request it again: the banner is back.
5. The switch off: run a normal build without `NEW_PRICING_FROM`. `/dashboard/usage` and `/api/account/usage` answer 404, and `banner.js` is byte for byte what it was.
6. Totals: as "Starter, a very good year" and "Starter, brand new", open Analytics. Free sees the offer, Pro sees the card under its statistics.
7. Download: as "Business, 1 million views" open Consent Logs and press Download CSV (about half a minute, stops at 250,000 and says so). Then with two days picked, as "brand new" (no records, no file), as the workspace admin (works), the editor (no button) and as Pro (a link to Business).
8. Monthly report: on http://localhost:4048 press "monthly report email" next to a Business account. It runs the real job as on the 1st of this month and shows the email. Press "Turn it off" in it, then the button, and look at Settings: the switch is off, and the email no longer comes. Try the seven-banner, not-shown, first-month and lifetime ones, and an address with a changed `s=`.
9. By the month: the two "paid by the month" accounts show the month, its price and when it renews. Buy with Monthly picked, then press "Pay by the year" on the upgrade page, also with the card that fails: the monthly plan stays until the bill is paid.
10. The support form: send it empty (both fields complain, the first one has focus), then filled in ("Message sent"). The demo's sender is pretend.
11. Buying: signed out on `/pricing`, press "Get Pro", pick Monthly, reload (still there), make an account with a new email. It goes straight to the pretend payment page. "Go back without paying" and the browser's Back both show the pop-up with "Nothing was charged". Then with demo39@example.com (Demo1234), first a wrong password: it asks for the password in the same place. demo40@example.com already has Pro and sees that instead. Escape closes and puts you back on the button.
12. Billing: each account on http://localhost:4048 has a "billing" link. Change a card, cancel and keep, pay by the month and call it off, pay the failed bill (it opens a new tab; go back to the first one), and open the two with a move waiting. As the workspace admin there is only who pays. "break it" at the bottom of the list shows the page while Stripe can't be reached: the plan is still there.
13. Tests: `npx vitest run lib/buy lib/billing app/api/support lib/plan lib/usage- lib/monthly-report.test.ts lib/consent-export lib/csv app/api/account lib/pricing-words.test.ts lib/visitor-payloads.test.ts app/api/stripe app/api/v1`. `lib/plan-usage.db.test.ts` starts a throwaway Postgres and is skipped when `initdb` is missing: check that it ran.

## What usually lies
- Google sign-in can't run in the demo. Check that the button asks for `callbackUrl=/upgrade?plan=X&period=Y&checkout=1`, then open that address signed in: only "Opening the payment page" may show, never the cards.
- A phone's keyboard can't be tried in a desktop browser. A 390 by 440 window comes close: the field you type in has to stay in view.
- After a payment in the demo, "Checking your payment" can stay for 20 seconds the first time. That is the demo building the page; the second time takes under a second.
- The narrowest cards are at 1280 to 1440 on `/upgrade`, not on a phone. Check there that the two Business sizes don't touch.
- "Free" never has a yearly total, and a quiet site on a big plan has a pace near zero: open the usage page for both after changing the sums.
- The demo's report counts days after the 1st in the year's total, because the demo pretends to be on the 1st. The real job runs on the day itself.
- The report's off link is signed with `NEXTAUTH_SECRET`. A new secret breaks links in emails already sent; Settings still works.
- A paid customer's plan has to be changed in Stripe. Changing `planTier` by hand in the database leaves this year's total as it was.
- The demo and the webhook tests use `scripts/pricing-demo-functions.mjs` in place of the SQL functions. A test runs the same steps through both and compares. Change one, change the other.
- Paid plans are looked at once a UTC day, also without any views, Free every hour. A paid account that goes over hears about it the next day at the latest.
- A true flag in `lib/plan-restrictions.ts` only says a plan allows a feature, not that it works. Data requests can't find anyone by name or email, and policy version history is saved but has no page. Check a feature before putting it on a card.
- The switch is read at build time for browser code. Changing it needs a new deployment.
- Moving up gives the bigger plan and its views once the difference is paid, counted from the day they moved. Until then nothing changes, whatever order Stripe's messages come in. The newest charge has to be for that plan, and no earlier bill may be unpaid (`lib/plan-payment.ts`).
- To see it in the demo: move up from `/upgrade` and pick a card that fails, or a bank that takes 20 seconds, on the pretend payment page. The page after it says what is going on, and "Pay the difference" opens the bill.
- The Stripe portal has to charge the difference right away and move people down at the end of the period.
- The last count of a year or month that is over never takes from the balance.
- The demo's page server sometimes dies with "require is not defined" when several pages load for the first time at once. Start it again.
- The demo's Stripe is pretend. Only a run against Stripe's test mode proves prices, portal settings and webhook events.
- A plan change can take 5 minutes to reach the counting endpoint, because plans are remembered that long. Views still land in the same daily totals, so nothing is counted twice.
- The CDN keeps a stopped script for up to 5 minutes and browsers for up to 10. A top-up clears the CDN copy only.
- `subscriptionStatus` is `ending` from the moment a plan is cancelled until it ends. It is written when Stripe sends an event, so a plan cancelled before this shipped shows it only after its next event.
- Existing accounts get notice before a limit applies to them, so an old account over its limit is not stopped on day one.
