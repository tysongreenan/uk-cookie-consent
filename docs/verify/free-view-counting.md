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
