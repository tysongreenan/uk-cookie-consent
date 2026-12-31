// What does our own site contact, before and after a cookie choice? A real browser, every outside request.
// Exits 1 if anything outside is contacted without an accepted choice.
//
//   node scripts/check-trackers.mjs http://localhost:3047
//   node scripts/check-trackers.mjs https://www.cookie-banner.ca
//
// Nothing is counted anywhere: requests to other services are recorded and then dropped, and so is
// everything the page tries to send to us, except the sign-in buttons' own routes.
// With NEXTAUTH_SECRET set (local only) the dashboard is opened signed in as a made-up account.
import { chromium } from 'playwright'

const BASE = (process.argv[2] || 'http://localhost:3047').replace(/\/$/, '')
const OWN = [new URL(BASE).host, 'www.cookie-banner.ca', 'cookie-banner.ca']
const PAGES = ['/', '/pricing', '/blog/ccpa-cpra-cookie-compliance-guide', '/auth/signin', '/dashboard']
const WAIT = 4000 // Tag Manager and the banner's lazy scripts arrive a few seconds late

const browser = await chromium.launch()

async function visitor({ saved, signedIn } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const outside = []
  await context.route('**/*', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue()
    if (!OWN.includes(url.host)) {
      outside.push(url.host + url.pathname)
      return route.abort()
    }
    if (request.method() !== 'GET' && !url.pathname.startsWith('/api/auth/')) return route.abort()
    return route.continue()
  })
  if (saved) {
    await context.addCookies([{ name: 'cookie_consent', value: encodeURIComponent(JSON.stringify(saved)), url: BASE }])
  }
  if (signedIn && process.env.NEXTAUTH_SECRET && /localhost/.test(BASE)) {
    const { encode } = await import('next-auth/jwt')
    const token = await encode({
      secret: process.env.NEXTAUTH_SECRET,
      token: { id: '00000000-0000-4000-8000-000000000000', email: 'check@example.test', iat: Math.floor(Date.now() / 1000), passwordMark: 'x' },
    })
    await context.addCookies([{ name: '__Secure-next-auth.session-token', value: token, domain: 'localhost', path: '/', secure: true }])
  }
  const page = await context.newPage()
  return { context, page, outside }
}

const open = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: 'load', timeout: 60000 })
  await page.waitForTimeout(WAIT)
}

const banner = (page) => page.locator('#cookie-consent-banner')
const accept = async (page) => {
  await page.locator('#cookie-accept-btn').click()
  await page.waitForTimeout(WAIT)
}
/** Open the preferences, set the statistics switch, save. */
const choose = async (page, statistics) => {
  await page.locator('#cookie-preferences-btn').waitFor({ state: 'attached' })
  await page.evaluate(() => document.getElementById('cookie-preferences-btn').click())
  await page.waitForTimeout(500)
  await page.evaluate((on) => {
    for (const id of ['func', 'performance', 'targeting', 'social']) {
      const box = document.getElementById(`cookie-${id}-toggle-modal`)
      if (box) box.checked = id === 'performance' && on
    }
    const save = ['cookie-save-prefs-btn', 'cookie-confirm-choices-btn', 'cookie-selection-btn']
      .map((id) => document.getElementById(id))
      .find((button) => button && button.offsetParent !== null)
    save.click()
  }, statistics)
  await page.waitForTimeout(WAIT)
}

const has = (list, host) => list.some((entry) => entry.includes(host))
const failures = []
const report = (scenario, path, outside, expect) => {
  const seen = [...new Set(outside)]
  console.log(`${scenario.padEnd(22)} ${path.padEnd(42)} ${seen.length ? seen.join('  ') : '(nothing outside)'}`)
  if (expect === 'nothing' && seen.length) failures.push(`${scenario} ${path}: ${seen.join(', ')}`)
  if (expect === 'trackers' && !(has(seen, 'posthog') && has(seen, 'googletagmanager'))) {
    failures.push(`${scenario} ${path}: PostHog and Google should both be asked, saw ${seen.join(', ') || 'nothing'}`)
  }
}

for (const path of PAGES) {
  const signedIn = path === '/dashboard'
  // The sign-in pages hide the banner on purpose, so the choice is made on the home page first.
  // Signed out, /dashboard is the sign-in page.
  const hidden = path.startsWith('/auth/') || (signedIn && !(process.env.NEXTAUTH_SECRET && /localhost/.test(BASE)))
  const choiceAt = hidden ? '/' : path
  // No choice, including scrolling and waiting on the page.
  let v = await visitor({ signedIn })
  await open(v.page, path)
  await v.page.mouse.wheel(0, 2000)
  await v.page.waitForTimeout(1500)
  if (!hidden && !(await banner(v.page).isVisible())) failures.push(`${path}: the banner did not show`)
  report('no choice yet', path, v.outside, 'nothing')
  await v.context.close()

  v = await visitor({ signedIn })
  await open(v.page, choiceAt)
  await choose(v.page, false)
  v.outside.length = 0
  await open(v.page, path)
  report('declined', path, v.outside, 'nothing')
  await v.context.close()

  v = await visitor({ signedIn })
  await open(v.page, choiceAt)
  await accept(v.page)
  if (hidden) await open(v.page, path)
  report('accepted', path, v.outside, 'trackers')

  // Withdrawn, in the same browser. Whatever is asked after saving counts.
  if (hidden) await open(v.page, choiceAt)
  await choose(v.page, false)
  v.outside.length = 0
  await open(v.page, path)
  report('withdrawn', path, v.outside, 'nothing')
  await v.context.close()

  v = await visitor({ signedIn, saved: { essential: true, functionality: true, analytics: true, marketing: true } })
  await open(v.page, path)
  if (signedIn && process.env.NEXTAUTH_SECRET && v.page.url().includes('/auth/')) failures.push('the made-up sign-in did not work')
  console.log(`${''.padEnd(22)} ended on ${new URL(v.page.url()).pathname}`)
  report('returning, accepted', path, v.outside, 'trackers')
  await v.context.close()
}

// Google sign-in is part of the service and works without a choice.
const v = await visitor()
await open(v.page, '/auth/signin')
await v.page.getByRole('button', { name: /google/i }).first().click()
await v.page.waitForTimeout(WAIT)
report('Google sign-in button', '/auth/signin', v.outside)
if (!has(v.outside, 'accounts.google.com')) failures.push('Google sign-in did not go to Google')
if (v.outside.some((entry) => !entry.startsWith('accounts.google.com'))) failures.push('Google sign-in asked for more than the sign-in')
await v.context.close()

await browser.close()
console.log(failures.length ? `\nFAILED\n${failures.join('\n')}` : '\nPASSED')
process.exit(failures.length ? 1 : 0)
