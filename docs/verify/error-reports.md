# Error reports

## What exists
- Sentry on the server (`sentry.server.config.ts`) and the edge (`sentry.edge.config.ts`). It is off while no `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` is set. There is none in the browser: it would be downloaded on every page.
- Both use `reportOptions` from `lib/error-report-options.ts`: the error, its stack, the route, the calls before it and the account id. No form contents, headers, cookies, address parameters, local variables, printed lines or screen recordings.
- Tests: `npx vitest run lib/error-report-options.test.ts`

## How to drive it
Never use the real project's key.
1. Start a small local server that writes down every request body (unzip gzip ones), and set the key to `http://abc@localhost:<its port>/1`.
2. Run the app against a made-up database (`scripts/pricing-demo.mjs` shows how) and send every form recognisable made-up values. Add a temporary route that throws.
3. Search what arrived for those values: none. The thrown errors must be there, with file and line.

## What usually lies
- Live keeps 1 in 10 traces. Set `tracesSampleRate` to 1 in a throwaway copy, or most tries prove nothing.
- `next dev` keeps the old options after an edit. Restart it.
