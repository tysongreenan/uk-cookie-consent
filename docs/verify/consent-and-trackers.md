# Consent and trackers on our own site

PostHog and Google Analytics wait for the banner's statistics choice (`components/providers/consented-analytics.tsx`). Tag Manager is added by the banner itself, after the same choice. Add any new tracker behind that gate, never in `app/layout.tsx`.

## Check it in a real browser
1. Production build with a made-up key: `NEXT_PUBLIC_POSTHOG_KEY=phc_made_up npm run build`, then `npx next start -p 3047`.
2. `NEXTAUTH_SECRET=... node scripts/check-trackers.mjs http://localhost:3047` (about a minute or two). Against live: `node scripts/check-trackers.mjs https://www.cookie-banner.ca`, where the dashboard is only checked signed out.

It opens /, /pricing, a blog post, sign-in and the dashboard with no choice, declined, accepted, withdrawn and returning, and lists every outside request. It drops them all, so nothing is counted.

## Good to know
- The sign-in and sign-up pages hide the banner. Someone who lands there without having chosen is not measured.
- A saved yes is the `cookie_consent` cookie. Being in a region where the banner assumes consent does not count.
- `lib/consent-gated-trackers.test.ts` runs the same rules without a browser, on every push.
