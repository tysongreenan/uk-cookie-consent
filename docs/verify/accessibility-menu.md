# Accessibility Menu (visitor widget)

## What exists
- Source: packages/a11y-widget/src (boot.ts, apply.ts, features/*). Built by `npm run build:a11y` into public/a11y/widget.v1.js, with lib/accessibility/build-hash.ts updated. Commit all three together.
- Loaded by banner.js (lib/accessibility/loader.ts) when the owner's plan has `hasAccessibilityMenu` and the banner has it on. Prefs live in localStorage `cb-a11y-prefs`, per origin (www and the bare domain do not share them).
- Builder tab: /dashboard/builder?tab=accessibility. Owner-facing preview: components/banner/a11y-menu-preview.tsx.

## How a user gets there
- Any customer site with the menu on: the floating Accessibility button. cookie-banner.ca's own banner has it off.
- Marketing: /features/accessibility-widget loads the real widget (components/accessibility/live-a11y-menu.tsx; "Try it on this page" opens it). The homepage section `/#accessibility` and that page show the React preview (components/accessibility/a11y-showcase.tsx) in `embedded` mode.

## How to drive it
- No dev server needed. Serve a folder containing a symlink `a11y -> <worktree>/public/a11y` with `python3 -m http.server`, and a page that sets `window.__cbA11yConfig` (copy the pro config from public/a11y/sandbox.html) and loads `/a11y/widget.v1.js`.
- Set prefs directly: `localStorage.setItem('cb-a11y-prefs', JSON.stringify({v:1,fontSize:150,fontWeight:0,lineHeight:0,letterSpacing:0,toggles:{stopAnimations:true},profile:null,lang:null,menuVoice:false}))`, then reload.
- Stop Animations: put a CSS transition, a CSS fade-in with `animation-fill-mode: both`, an infinite CSS spinner and a delayed `element.animate()` on the page. Expect: fade-in opacity 1, spinner and infinite WAAPI `paused`, finite WAAPI `finished`, transition at its end value.
- Bigger text: `<p>` with a `<strong>` inside must end the same px size. Content added later (client-side navigation) must be scaled on its first frame: sample `getComputedStyle(h1).fontSize` every rAF after the click.
- Client-side navigation: run `next dev`, inject the config and script with Playwright `addInitScript`, click an internal link.
- Body swap (Turbo/Astro style): `document.body.replaceWith(newBody); document.documentElement.className = ''`. Expect the host `#cb-a11y-host` back and the `cb-a11y-*` classes back.

- Marketing page leak check: turn something on, click the header link to /pricing (client nav). Expect `#cb-a11y-host` display none, no `[data-cb-a11y-fs]`, no `cb-a11y-` classes. Back again shows the button (settings were reset on leave, on purpose).
- Embedded preview: `[aria-modal="true"]` must not match the showcase; the only one on / is the site's own hidden cookie-preferences modal. Escape outside the frame must not close it.

## What usually lies
- jsdom has no cascade or layout, so unit tests stub getComputedStyle. A green unit test does not prove inherited sizes; check in Chrome.
- Loops driven by requestAnimationFrame (canvas, JS tickers) cannot be stopped from outside. That is expected, not a regression.
- Playwright's bundled Chromium may be missing; use `chromium.launch({ channel: 'chrome' })`.
