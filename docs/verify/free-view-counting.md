# Free plan view counting

Counts how many times a free account's banner is shown each month. Counting only: nothing is switched off yet.

## What counts
- One view = the banner shown to a visitor who has not chosen yet. Visitors with a saved choice do not count.
- Stored in `free_view_counts`, one row per banner per UTC month. No visitor details.
- Paid banners are not counted here (they have analytics).

## Before deploying
- Apply `supabase/migrations/20261214000001_free_view_counts.sql` first. Without it every free view logs an error.

## Check it
1. Open `/api/v1/banner.js?id=<free banner id>&nocache=1`. The script contains `_cbCountFreeView` with `var weight = 1`.
2. Same URL for a paid banner: no `_cbCountFreeView`.
3. Load a page with the free banner in a private window. One POST to `/api/v1/track` with `{"type":"view","weight":1}` returns `{"success":true}`.
4. `select * from free_view_counts where banner_id = '<id>'` shows `views` up by 1. Reload after choosing: no new request.
5. Set that row's `views` to 2000 or more: the script (after `nocache=1`) shows `var weight = 20`, and about 1 page load in 20 sends a view worth 20.

## Tests
- `npx vitest run lib/free-views.test.ts app/api/v1/track`

# High-traffic paid banners (sampling)

A paid banner with 250,000 or more views in the last 30 days reports 1 page view in 20. Each reported event counts for 20, and pages are stored by section (`/products/*`). Consent log records are never sampled.

## Before deploying
- Apply `supabase/migrations/20261214000002_weighted_banner_stats.sql` first. The tracking endpoint calls `record_banner_stat` and `record_banner_visitor`; without them paid stats stop recording.

## Check it
1. `/api/v1/banner.js?id=<busy paid banner>&nocache=1` contains `var _cbSampleWeight = 20`. A normal paid banner shows `1`.
2. On the busy banner, about 1 page load in 20 sends `/api/v1/track`, with `"weight":20` on each event. The others send nothing to `/api/v1/track`.
3. `/api/v1/consent-log` still fires on every accept or reject.
4. Dashboard totals for the banner keep the same daily level as before the change. Top Pages shows sections ending in `/*`.
5. Accessibility Menu events still send on every use (no weight).
