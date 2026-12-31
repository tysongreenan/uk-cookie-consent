# Data requests and chargeback evidence

## What exists
- Data requests (`app/dashboard/data-requests`): a customer logs a visitor's request to see their data, confirms who they are, and makes a PDF report. `lib/data-access-report.ts` writes it, `lib/dsar-pdf-template.tsx` prints it.
- A saved choice can only be found by its consent ID. No name, email or IP address is saved with it, on purpose, so the form keeps those only to say who asked.
- Visitors can hardly ever know their ID: banner.js makes a new one per choice, writes it to the browser's console at that moment, and keeps it nowhere. The cookie doesn't hold it, and `hashed_cookie_id` is nearly always just a hash of the ID, so that can't find anyone either.
- The search takes the workspace's owner and ID (`findConsentRecords`), never the person who logged the request, whose other workspaces have records too. Only the owner and admins can search or download.
- The report says what we keep and that nothing deletes it. If that changes, change `lib/data-access-report.ts`.
- Chargeback evidence (`app/api/admin/dispute-evidence`, `lib/dispute-evidence.ts`): what we have on file about one customer. The Stripe webhook also builds it when a dispute opens, and only logs a line.

## How a user gets there
- `/dashboard/data-requests`. The menu link only shows on a paid plan with a banner.
- The evidence has no page. Its route file shows how to call it. It takes the Stripe customer ID, which Stripe shows on the dispute, and no email address, because request addresses end up in the logs.

## How to drive it
- "New Request", fill in an email address (a name is optional), "Add request". Open it in the list, "Confirm Identity Verified", then "Make report" and "Download PDF Report".
- Put a consent ID in the box first to search. One without a record says "No record with this ID in this workspace." and offers "Search again" or "Make a report that says so". The request stays open until a report is made.
- `POST /api/data-access-requests/<id>/generate` takes `{ consentId }`. An ID with no record answers 404 with code `no_record` and the request stays open. With `reportNothingFound: true` it makes a report whose first line says "No record with this ID".
- Without an ID, the report's first line says that no search was done.
- The API calls need the header `x-requested-with: dashboard`.
- Evidence: without its key it answers 401. With it, a made-up customer ID gives 404, which proves the database connection without showing anyone's data.

## What usually lies
- Prisma works on your machine and always fails on the live site, because Vercel can't reach the address it uses. Use supabase-js. `lib/live-setup.test.ts` checks this.
- A column that exists in `prisma/schema.prisma` may not exist in the live database. Test against a copy of the live structure.
- `next dev` never shows a cached database answer. Check the evidence route in a production build: change a row, call again, and the answer must change.
- The webhook marks all of a customer's payments when one is refunded or disputed, so the evidence only says that there was a refund. Look in Stripe for which payment it was.
- The evidence uses the newest 500 log entries, and says so when there are more.
- `User.createdAt` has no time zone. Read it as UTC.
