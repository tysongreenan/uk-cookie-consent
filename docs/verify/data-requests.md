# Data requests

## What exists
- Data requests (`app/dashboard/data-requests`): a customer logs a visitor's request to see their data, confirms who they are, and makes a PDF report. `lib/data-access-report.ts` writes it, `lib/dsar-pdf-template.tsx` prints it.
- The report can't find anyone by name, email or IP address, because none of them is saved with a consent choice. It says so in each section. Searching by consent ID works in the library, but the form and the table don't offer it yet.

## How a user gets there
- `/dashboard/data-requests`. The menu link only shows on a paid plan with a banner.

## How to drive it
- "New Request", pick Name, Email or IP Address, fill in both fields, "Create & Track Deadline". Open it in the list, then "Confirm Identity Verified", "Generate Report", "Download PDF Report".
- The report says 0 records, and each of the first three sections says why it is empty.
- The API calls need the header `x-requested-with: dashboard`.

## What usually lies
- Prisma works on your machine and always fails on the live site, because Vercel can't reach the address it uses. Use supabase-js.
- A column that exists in `prisma/schema.prisma` may not exist in the live database. Test against a copy of the live structure.
