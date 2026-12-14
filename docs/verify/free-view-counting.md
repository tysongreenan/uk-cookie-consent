# Free plan view counting and high-traffic sampling

## What exists
- Free accounts: each banner view is counted per banner per UTC month in `free_view_counts`. One view = the banner shown to a visitor who has not chosen yet. Visitors with a saved choice do not count. No visitor details are stored. Counting only: nothing is switched off yet. Paid banners are not counted here.
- Free banners are counted in full until 2,000 views in the month. After that only 1 view in 20 is sent, each worth 20.
- Paid sampling: a paid banner with 250,000 or more views in the last 30 days sends 1 page view in 20. Each event counts for 20 and pages are stored by section (`/products/*`).
- Never sampled: consent log records and Accessibility Menu events.
- The server only believes weight 20 for a banner at least half-way to the threshold (125,000 views in 30 days for paid, 1,000 in the month for free). Otherwise it counts 1.
- Deploy order: apply `supabase/migrations/20261214000001_free_view_counts.sql` and `supabase/migrations/20261214000002_weighted_banner_stats.sql` first. Without them free views log errors and paid stats stop recording.
- Tests: `npx vitest run lib/free-views.test.ts app/api/v1/track`

## How a user gets there
A visitor loads any page of a customer site that has the banner script. There is no dashboard screen for this yet.

## How to drive it
1. Open `/api/v1/banner.js?id=<free banner id>&nocache=1`. It contains `_cbCountFreeView` with `var weight = 1`. A paid banner has no `_cbCountFreeView`.
2. Load a page with the free banner in a private window. One POST to `/api/v1/track` with `{"type":"view","weight":1}` returns `{"success":true}`. Check `select * from free_view_counts where banner_id = '<id>'`: `views` is up by 1. Reload after choosing: no new request.
3. Set that row's `views` to 2000 or more and reload the script with `nocache=1`: it shows `var weight = 20`.
4. For a busy paid banner the script contains `var _cbSampleWeight = 20` (a normal one shows `1`). Sent events carry `"weight":20`. `/api/v1/consent-log` still fires on every choice. Top Pages shows sections ending in `/*`.

## What usually lies
- banner.js bakes in the track URL from `NEXT_PUBLIC_BASE_URL`. On localhost the browser posts views to production, not your local server, unless that env var points at localhost. Check the server side with curl against the local `/api/v1/track`.
- Sampled impressions go out by a beacon when the page is hidden or closed. Playwright does not show this on a real unload. Dispatch `pagehide` on the page to see it.
- A busy banner only sends 1 page load in 20. Force `Math.random` to test both branches.
- The server accepts weight 20 only for a banner at least half-way to the threshold. A forged weight on a quiet banner counts as 1.
- Browsers can keep an older copy of the script after a threshold is crossed (the ETag changes only on a banner edit or a deploy). Counts stay correct because the weight and the 1-in-N chance travel together.
