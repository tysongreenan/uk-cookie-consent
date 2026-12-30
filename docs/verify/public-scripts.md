# Public scripts (banner.js and a11y.js)

## What exists
- `/api/v1/banner.js?id=<banner id>`: the banner script every customer site loads. Browsers keep it for an hour. Vercel's CDN keeps a copy for 30 minutes, then for up to a day hands out the old one while it fetches a new one.
- A banner without geo rules has one CDN copy for everybody. With geo rules it has one per country, or per country and region if a rule needs the region. The `vary` header says which.
- `/api/v1/a11y.js?id=<banner id>`: the Accessibility Menu loader. Browsers and the CDN both keep it for 5 minutes.
- Both read the database only when the CDN has no fresh copy. Those reads must never go into the Next fetch cache (`fetchCache = 'force-no-store'` in each route).
- These two, `/api/v1/track` and `/api/v1/consent-log` count requests per visitor in the server's memory (`lib/memory-rate-limit.ts`), not in the database.
- `/api/v1/track` and `/api/v1/consent-log` only take requests for a banner that exists, belongs to the account and is on (or was switched off less than two days ago: browsers still have the script). Both share `lib/visitor-endpoint.ts`.
- Limits per address and server: 120 consent records and 30 statistics requests a minute. A consent record may be 4 KB and holds the three categories only. A statistics request makes at most 10 database writes.
- `/api/v1/track` saves all banner events of a request with one database call, `record_banner_events`, all or nothing. If the database says that call failed, it uses the two older calls per event. If there is no clear answer it doesn't try again: a statistic may be missed, but never counted twice. Look for `events RPC failed` in the logs. The function must be on the live database before code that uses it.
- Those two remember the banner and plan lookups for 5 minutes in Vercel's runtime cache (`lib/visitor-lookups.ts`), so a plan or banner change can take that long to reach them. It is shared by all servers and costs money per read and write: only a yes is remembered, never a refusal. A remembered answer never refuses a consent record; the database is asked again first.
- `banner.js` gives all its database reads together 2 seconds. After that it answers as if the database is down (503, `no-store`), because the page waits for the script.
- A consent record is legal proof, and the browser never hears about a refusal. If the database doesn't answer a check, the record is saved unchecked; look for `keeping the record unchecked` in the logs. `lib/visitor-payloads.test.ts` runs the real script and posts what it sends; keep it passing.
- Tests: `npx vitest run app/api/v1 lib/visitor-payloads.test.ts lib/banner-route.test.ts lib/banner-cache.test.ts lib/memory-rate-limit.test.ts`

## How a user gets there
A visitor loads any page of a customer site that has the script tag.

## How to drive it
1. `npm run build`, delete `.next/cache/fetch-cache`, then `npx next start -p 3457`.
2. Request each script a few times. Both return 200 and JavaScript.
3. `.next/cache/fetch-cache` must stay empty. Any file there is a database read that Vercel would bill as a cache write.
4. Switch the Accessibility Menu off for a banner, then request `a11y.js` again: it says "Not enabled for this banner" without a restart.
5. Play different visitors with `-H 'x-vercel-ip-country: CA' -H 'x-vercel-ip-country-region: QC'`. Scripts may differ only when the `vary` header names the header you changed.
6. Database trouble: restart with `SUPABASE_SERVICE_ROLE_KEY=wrong npx next start -p 3457`. `banner.js` must answer 503 with `no-store`, never 404.
7. On the live site, `curl -sI` the script twice. The second answer has `x-vercel-cache: HIT`, and `age` may climb to 1800.
8. Post a consent record by hand to a local server on a local database, never to live: a real one answers `{"success":true}` and adds a row to `consent_records`. A made-up banner id answers `unknown_banner`, and one more category or a query string in `pagePath` is dropped.
9. After a release, compare new `consent_records` per minute with the same time on earlier nights, and search the logs for `[CONSENT-LOG] Refused`.

## What usually lies
- `next dev` caches differently. Only a production build shows this problem.
- `force-dynamic` looks like it turns caching off. In Next 14 route handlers it did not cover `fetch`, and supabase-js uses `fetch`. Next 15 stopped saving those by default. Keep `fetchCache = 'force-no-store'` anyway, so a setting or an upgrade can't bring it back.
- In production the CDN hides changes for up to 30 minutes, plus one more visit. Saving the banner in the builder or through the API clears it. A plan change or a direct database edit does not: run `vercel cache invalidate --tag banner-<id>`. Add `&nocache=1` to skip the CDN.
- Vercel overwrites the `x-vercel-ip-*` headers, so step 5 only works locally.
- A longer CDN time looks like a saving and is the opposite. Browsers count the copy's `age` against their hour, so past an hour every page view becomes a billed request.
