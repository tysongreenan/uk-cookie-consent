# Scheduled jobs

## What exists
Vercel calls these on a schedule (`crons` in `vercel.json`, times in UTC). The code is in `app/api/cron/<name>/route.ts`.
- `cleanup-rate-limits`, every day: deletes the counters behind the rate limits once they are 24 hours old. They hold IP addresses. The data request report says "Up to 2 days" because of this job (`lib/data-access-report.ts`).
- `cleanup-audit-log`, every Sunday: deletes log entries older than 13 months.
- `consent-partitions`, monthly on the 20th: makes the tables for the next 3 months of consent records.
- `dsar-deadlines`, every day: reminders for data requests.
- `banner-health`, every 10 minutes: emails when the banner script stops working.
- `plan-usage`, every hour: view limits, top-ups and their emails. Free accounts every time, paid ones once a day. Answers `{"ok":true,"off":true}` until the new pricing is on (`plans-and-usage.md`). Between 14:00 and 18:00 UTC it also sends the traffic check, once that is on (`traffic-check.md`).
- `traffic-spike`, every hour: emails `ADMIN_EMAILS` when a banner's views look like a bot. That means at least 3 times its normal day and 50,000 views over it, while accepts and rejects did not rise with them (`lib/traffic-spike.ts`). One email per banner per incident, then an all-clear. Customers are never emailed. A flood at about 8 times normal is caught within 9 hours, whatever time it starts. Free banners are only checked once the new pricing is on (`plans-and-usage.md`): until then they have no daily totals.

## How to drive it
- `curl -H "authorization: Bearer $CRON_SECRET" http://localhost:3047/api/cron/cleanup-rate-limits` answers `{"success":true,"deleted":N}`. Without the key it answers 401.
- Try it on a copy of the live structure with made-up rows: some 25 hours old, one 2 hours old. Only the old ones go. Add two more old rows and call it again: the second call must delete those too.
- `traffic-spike` answers `{"ok":true,"checked":N,"alerted":M}`. `checked` counts banners with 50,000+ views today or yesterday. It sends real email: try it only on a copy, with `ADMIN_EMAILS` set to your own address.
- Tests: `npx vitest run app/api/cron lib/traffic-spike.test.ts`

## What usually lies
- On Next 14 a job could say "success" and do nothing, because a production build repeated its first database answer. `next dev` never showed it. Next 15 stopped saving those answers. The clean-up jobs keep `fetchCache = 'force-no-store'`, so a setting or an upgrade can't bring it back.
- "success" can come from the job while the database function does less than you think. Look at the rows.
- Nobody gets an email when a clean-up job fails. It only shows in the Vercel log.
- `traffic-spike` compares UTC days. Today is compared with the same share of a normal day, never less than 6 hours of it. A flood lasting more than a week starts to count as normal, and the all-clear goes out although it is still going.
- Database functions reach live by hand, after the merge. A job that needs a new one fails until then.
