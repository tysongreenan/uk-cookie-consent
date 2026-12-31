# The free 7-day traffic check

## What exists
Someone new puts our banner on their site on Free. After 7 whole days they get one email, ever: their views, about how many that is a month, and the plan that fits.

Off until `TRAFFIC_CHECK_FROM=YYYY-MM-DD` holds a day that has come (`trafficCheckFrom` in `lib/plan-settings.ts`) and the new pricing is on. Changing it needs a new deployment. While it is off nothing is sent, asked of the database or shown. **The words of the email need Tyson's approval before it is switched on.**

- The rules are in `lib/traffic-check.ts`, the words in `trafficCheckEmail` (`lib/plan-emails.ts`), the numbers and prices in `lib/plan-settings.ts`.
- **The week**: seven whole UTC days, starting the day after the first view. More than two days in a row without a view, or fewer than 10 views in the week, means it wasn't really live (a test on localhost, a try-out): the week starts over at the next day with views. A site that never gets 10 views a week gets no email.
- **Who**: on Free, never paid, no lifetime plan, and no banner views at all from before the switch day. A workspace counts together and its owner gets the email. All banners are added up, as the plan does.
- **The number**: `banner_stats`, seven days times 30/7, rounded to two digits and called an estimate.
- **Bots**: a day three times the middle of the other six, 500 or more views over it, while accepts, declines and closes didn't rise with it, is left out and named. When what is left has hardly any choices either (under 1%; real banners are above 3%), the email gives no number and says not to buy. Those views do still count toward the free limit, and the email says so.
- **The plan**: the smallest that includes the number. When a smaller plan with $5 packs costs less, it says that too.
- **When**: the hourly job, from 14:00 to 18:00 UTC, after all other notices, five an hour at most. At most 14 days late, never later.
- **Never two emails about views within 24 hours**: the check waits for limit notices, and limit notices wait for the check. It also waits while the banner is off or stops within a day.
- **Once**: `plan_notices`, kind `traffic-check`, period `first`.
- **Unsubscribing**: it suggests a plan, so it is an offer under Canada's anti-spam law. The signed link goes to `/unsubscribe`, where the button (a POST) does it. Mail programs' own button posts to `/api/unsubscribe`. Both work with every switch off. It is kept as a `plan_notices` row, kind `unsubscribed`, period `offers`. Someone who turned off the monthly report gets no check either. Without `BUSINESS_ADDRESS` nothing is sent and the job reports an error.
- Someone who replies "unsubscribe" to any email isn't in there by itself: a person has to add that row.
- **On the site**: one line under the visitor choices on `/pricing`, and "Traffic check, day 3 of 7: 127 views so far" next to the number of banners on `/dashboard`, for the owner and workspace admins, while a week runs and an email will follow.

## How to drive it
1. `node scripts/pricing-demo.mjs`, then "Free, new, third day of the traffic check" at http://localhost:4048, link "dashboard". `/pricing` shows the line. With `TRAFFIC_CHECK_FROM=` in front of the command both are gone.
2. Look at 320, 375, 768 and 1280 wide: nothing sticks out, and picking a number of visitors moves nothing.
3. `npx vitest run lib/traffic-check.test.ts` runs the real job on made-up accounts: who gets it, when, both orders with a limit notice, bots, and unsubscribing.
