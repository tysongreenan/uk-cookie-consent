# UI shell and banner builder

## What exists
- Marketing pages: header (floating pill nav), footer, homepage sections (components/landing/v2/*), inner-page hero (components/integrations/inner-hero.tsx), integrations with Simple Icons logos (components/integrations/brand-logos.tsx).
- Auth frame: components/auth/auth-shell.tsx, used by /auth/signin, /auth/signup, /auth/forgot-password, /auth/reset-password.
- Public builder: components/landing/interactive-banner-demo.tsx, rendered on / and /builder.
- Dashboard builder: app/dashboard/builder/page.tsx (section tablist, framed preview, save states, install code with copy).
- A new account's first visit to the dashboard builder: a loading screen until its first banner is saved, then Install snippet opens, first in the list and marked "Next". The other steps show an install reminder (components/banner/install-reminder.tsx) until the code is copied. Existing customers get none of this.
- Dashboard pages share components/dashboard/page-header.tsx. Docs: app/docs/page.tsx, with a sticky "On this page" list.
- Shared: components/ui/button.tsx (press scale), tabs.tsx, code-block.tsx (copy button with a role=status bubble), the `.reveal` class in globals.css, the `theme-light` class, which pins product mockups light in dark mode.

## How a user gets there
- / , /builder, /pricing, /features, /compliance, /integrations and /integrations/<platform>, /docs
- /integrations/ai is off for now and sends people to /integrations (a temporary redirect in next.config.mjs)
- /auth/signin (header "Sign In"), /auth/signup (header "Sign up for free")
- /dashboard/builder (after sign-in; /dashboard redirects there for a user with no banners), sidebar links to every other dashboard page
- First visit: sign up; or design in /builder and sign up from there; or pay first (?from=upgrade); or Google (a full page load instead of a move inside the app)
- Builder deep link: /dashboard/builder?tab=<compliance|brand|design|content|language|scripts|cookie-settings|accessibility|behavior|geo-targeting|analytics|code>

## How to drive it
- Builder rail: `[role="tablist"][aria-label="Banner builder sections"] [role="tab"]`. Arrow, Home and End keys move between tabs; check `aria-selected="true"` follows.
- First visit: `#code-tab` is selected and first, `?id=` is in the address, and the code and "Copy install snippet" are on screen without scrolling at 1440 and 390. On another step, `[aria-labelledby="install-reminder-title"]` is there. Copy from it: focus lands on `#code-tab`, "Next" turns into a dot, and the list keeps its order until a reload.
- Existing customer, new browser: sign in with `callbackUrl=/dashboard/builder?new=1` (a stop at /dashboard would tell the browser about them), then Save Draft. Install snippet opens without "Next", and Brand shows no reminder.
- Slow or refused first save: delay or fail `POST /api/banners/simple` with Playwright's `page.route`. The builder opens by itself after 8 seconds, shows "Copy saves this banner" where the code goes, and copying does save it.
- Back to the window: open `?id=<id>&tab=code`, click Brand, fire `visibilitychange` on the document. It must stay on Brand.
- Copy buttons: `button[aria-label^="Copy"]`, then read the sibling `[role="status"]` text ("Copied" or "Copy failed"). It clears after 2s.
- Sign in error path: submit a wrong password and expect the destructive Alert text.
- Dark mode: Playwright `colorScheme: 'dark'` (next-themes defaults to system).
- Sideways scroll: `document.documentElement.scrollWidth - innerWidth` must be 0 at 390 and 1440.
- Late pages: after a build, `grep -rl '<div hidden id="S:' .next/server/app` must list nothing. A hit is a page that shows its loading placeholder first and its real content late. React 19 does that to any block over 12.8 kB, and it looks fine on a fast computer. `app/loading-files.test.ts` guards the usual cause.

## What usually lies
- The banner preview's colors come from banner config, not the site theme. Blue or green buttons inside the preview are not a restyle miss.
- Two builders share patterns but not code: fixing interactive-banner-demo.tsx does not fix app/dashboard/builder/page.tsx.
- The dev server shows a 500 while any agent has a half-written file. Check the dev log before blaming your change.
- A fake session may not be able to save. The builder then opens on Install snippet with "Copy saves this banner" and no code, and copying shows "Copy failed". That is the error path working, not a bug.
- What makes a visit the "first" is in localStorage: `cookie_banner_has_ever_created:<user id>`, and `cb-install-snippet-copied:<banner id>` (`0` made in this browser, `1` copied). With neither, it is an older banner or another computer, and the builder says nothing about installing. The save's own answer (`isFirstBanner`) can rule it out too.
- The page test fakes the address. After a save the builder puts `?id=` there with `history.replaceState`, and Next keeps `useSearchParams` in step (checked on 15.5). Check that in a real browser after a Next upgrade.
- To save for real, use a throwaway Postgres with PostgREST in front (DATABASE_URL and NEXT_PUBLIC_SUPABASE_URL), never the live database.
- PostHog ignores headless browsers, so no event arrives and it looks broken. Set a normal user agent and hide `navigator.webdriver` first.
- The site's own cookie banner covers the bottom of screenshots. Dismiss it, or crop it out.
