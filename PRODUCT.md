# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two buyers, weighted equally (confirmed 2026-12-13):

- **Canadian small businesses.** Owners and marketers who need a cookie banner on their own site for PIPEDA and Quebec Law 25, often with GDPR or CCPA visitors too. They want it cheap, quick, and not a legal research project.
- **Agencies and developers.** People who set banners up on many client sites (for example Sway's client work, including Well.ca). They care about one script, Google Tag Manager behavior, per-site settings, and not breaking a client's tags.

Lead with small businesses on public pages, with a clear path for agencies.

## Product Purpose

Cookie-Banner.ca builds a cookie consent banner, then serves it with one script tag. It blocks non-essential scripts until a visitor chooses, records consent, and passes consent signals to Google Consent Mode v2 and GTM. Success is a banner that is live on the customer's site, matches their brand, and stops tracking before consent.

## Positioning

Built in Canada for PIPEDA and Quebec Law 25 first, with geo rules (French banners for Quebec visitors, implied consent where allowed), at a small yearly price that follows how often the banner is shown, instead of an enterprise subscription.

## Operating Context

- Public marketing site: homepage, pricing, features, compare pages, compliance and location guides, blog, help center, free tools (cookie scanner, policy generators).
- Logged-in app: dashboard, banner builder, consent logs, analytics, team, billing.
- Customers paste one script on WordPress, Shopify, Squarespace, Webflow, or custom sites, often next to GTM.

## Capabilities and Constraints

- Plans until the new pricing is switched on: Free; Pro at $99 one-time or $99/year (USD).
- Plans once `NEW_PRICING_FROM` is set: Free, Starter, Pro and Business, billed once a year in USD, each with a number of banner views. Free gets them each month. Paid plans are shown by the month but get twelve times that as one total for their billing year. Prices and limits live only in `lib/plan-settings.ts`. A free banner stops when it stays over its limit; a paid one does not.
- Any page that names a price, a plan or a limit holds both versions, with `byPricing(today, new)` from `lib/pricing-words.ts`. `lib/pricing-words.test.ts` fails on old wording.
- Modes for GDPR, PIPEDA, Quebec Law 25, CCPA; Google Consent Mode v2; IAB TCF v2.2 toggle on Pro; not a Google-certified CMP.
- A banner does not make a site legally compliant. Never claim compliance, guarantees, or "processed in Canada".
- Rankings are recovering from a 2026 drop: keep URLs, H1s, titles and page copy stable during visual work.

## Brand Commitments

- Name: Cookie-Banner.ca. Plain, short copy; no jargon or filler.
- Visual direction is pinned by Tyson (2026-12-13): the "electric ledger" style reference (navy and electric blue, mono labels, square cards, 1px rules, no shadows), followed closely, with free substitute fonts: DM Sans, Source Serif 4 for display headings (Tyson rejected Cormorant Garamond), IBM Plex Mono.

## Evidence on Hand

- Real product: live banner builder, banner previews, consent logs, cookie scanner.
- No approved customer logos, testimonials, or metrics for public use. Do not invent them; a logo rail or story needs Tyson's sign-off on real names first.

## Product Principles

1. Show the banner working, not claims about it.
2. Honest about limits: a consent tool, not a compliance guarantee.
3. Canada first, then GDPR and CCPA.
4. Setup in minutes, with one script.

## Accessibility & Inclusion

WCAG 2.2 AA for the site and the banners it generates (contrast, keyboard, focus, reduced motion).
