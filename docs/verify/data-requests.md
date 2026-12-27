# Data requests and chargeback evidence

## What exists
- Data requests (`app/dashboard/data-requests`): a customer logs a visitor's request to see their data, confirms who they are, and makes a PDF report. `lib/data-access-report.ts` writes it, `lib/dsar-pdf-template.tsx` prints it.
- The report can't find anyone by name, email or IP address, because none of them is saved with a consent choice. It says so in each section. Searching by consent ID works in the library, but the form and the table don't offer it yet.
- Chargeback evidence (`app/api/admin/dispute-evidence`, `lib/dispute-evidence.ts`): what we have on file about one customer. The Stripe webhook also builds it when a dispute opens, and only logs a line.

## How a user gets there
- `/dashboard/data-requests`. The menu link only shows on a paid plan with a banner.
- The evidence has no page. Its route file shows how to call it. It takes the Stripe customer ID, which Stripe shows on the dispute, and no email address, because request addresses end up in the logs.

## How to drive it
- "New Request", pick Name, Email or IP Address, fill in both fields, "Create & Track Deadline". Open it in the list, then "Confirm Identity Verified", "Generate Report", "Download PDF Report".
- The report says 0 records, and each of the first three sections says why it is empty.
- The API calls need the header `x-requested-with: dashboard`.
- Evidence: without its key it answers 401. With it, a made-up customer ID gives 404, which proves the database connection without showing anyone's data.

## What usually lies
- Prisma works on your machine and always fails on the live site, because Vercel can't reach the address it uses. Use supabase-js. `lib/live-setup.test.ts` checks this.
- A column that exists in `prisma/schema.prisma` may not exist in the live database. Test against a copy of the live structure.
- `next dev` never shows a cached database answer. Check the evidence route in a production build: change a row, call again, and the answer must change.
- The webhook marks all of a customer's payments when one is refunded or disputed, so the evidence only says that there was a refund. Look in Stripe for which payment it was.
- The evidence uses the newest 500 log entries, and says so when there are more.
- `User.createdAt` has no time zone. Read it as UTC.
