# UI shell and banner builder

## What exists
- Marketing pages: header (floating pill nav), footer, homepage sections (components/landing/v2/*), inner-page hero (components/integrations/inner-hero.tsx), integrations with Simple Icons logos (components/integrations/brand-logos.tsx).
- Auth frame: components/auth/auth-shell.tsx, used by /auth/signin, /auth/signup, /auth/forgot-password, /auth/reset-password.
- Public builder: components/landing/interactive-banner-demo.tsx, rendered on / and /builder.
- Dashboard builder: app/dashboard/builder/page.tsx (section tablist, framed preview, save states, install code with copy).
- Dashboard pages share components/dashboard/page-header.tsx. Docs: app/docs/page.tsx, with a sticky "On this page" list.
- Shared: components/ui/button.tsx (press scale), tabs.tsx, code-block.tsx (copy button with a role=status bubble), the `.reveal` class in globals.css, the `theme-light` class, which pins product mockups light in dark mode.

## How a user gets there
- / , /builder, /pricing, /features, /compliance, /integrations and /integrations/<platform>, /docs
- /auth/signin (header "Sign In"), /auth/signup (header "Sign up for free")
- /dashboard/builder (after sign-in; /dashboard redirects there for a user with no banners), sidebar links to every other dashboard page
- Builder deep link: /dashboard/builder?tab=<compliance|brand|design|content|language|scripts|cookie-settings|accessibility|behavior|geo-targeting|analytics|code>

## How to drive it
- Builder rail: `[role="tablist"][aria-label="Banner builder sections"] [role="tab"]`. Arrow, Home and End keys move between tabs; check `aria-selected="true"` follows.
- Copy buttons: `button[aria-label^="Copy"]`, then read the sibling `[role="status"]` text ("Copied" or "Copy failed"). It clears after 2s.
- Sign in error path: submit a wrong password and expect the destructive Alert text.
- Dark mode: Playwright `colorScheme: 'dark'` (next-themes defaults to system).
- Sideways scroll: `document.documentElement.scrollWidth - innerWidth` must be 0 at 390 and 1440.

## What usually lies
- The banner preview's colors come from banner config, not the site theme. Blue or green buttons inside the preview are not a restyle miss.
- Two builders share patterns but not code: fixing interactive-banner-demo.tsx does not fix app/dashboard/builder/page.tsx.
- The dev server shows a 500 while any agent has a half-written file. Check the dev log before blaming your change.
- A fake session cannot save, so the builder's copy-snippet (which saves first) shows "Copy failed". That is the error path working, not a bug.
- The site's own cookie banner covers the bottom of screenshots. Dismiss it, or crop it out.
