# Public scripts (banner.js and a11y.js)

## What exists
- `/api/v1/banner.js?id=<banner id>`: the banner script every customer site loads. Vercel's CDN keeps each country/region copy for 5 minutes; browsers keep it for an hour.
- `/api/v1/a11y.js?id=<banner id>`: the Accessibility Menu loader. Same idea, but browsers keep it for 5 minutes.
- Both read the database only when the CDN has no fresh copy. Those reads must never go into the Next fetch cache (`fetchCache = 'force-no-store'` in each route).
- Tests: `npx vitest run app/api/v1 lib/banner-route.test.ts`

## How a user gets there
A visitor loads any page of a customer site that has the script tag.

## How to drive it
1. `npm run build`, delete `.next/cache/fetch-cache`, then `npx next start -p 3457`.
2. Request each script a few times. Both return 200 and JavaScript.
3. `.next/cache/fetch-cache` must stay empty. Any file there is a database read that Vercel would bill as a cache write.
4. Switch the Accessibility Menu off for a banner, then request `a11y.js` again: it says "Not enabled for this banner" without a restart.

## What usually lies
- `next dev` caches differently. Only a production build shows this problem.
- `force-dynamic` looks like it turns caching off. In Next 14 route handlers it does not cover `fetch`, and supabase-js uses `fetch`.
- In production the CDN hides changes for up to 5 minutes unless the banner was saved in the builder, which clears it. Add `&nocache=1` to skip the CDN.
