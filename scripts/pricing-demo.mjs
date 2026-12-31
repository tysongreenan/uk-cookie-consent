/**
 * Opens this checkout with the new pricing switched on and made-up accounts.
 *
 *   node scripts/pricing-demo.mjs        then open http://localhost:4048
 *
 * Nothing real is behind it: the database is a list in this file's memory, there is
 * no email key (the monthly report is caught and shown here), and paying goes to a pretend page (pricing-demo-stripe.mjs). It refuses to start next to an env
 * file, so it can't pick up live settings by accident.
 */
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { SWITCHED_ON_DAYS_AGO, accounts, tables, waiting } from './pricing-demo-data.mjs'
import { planFunctions } from './pricing-demo-functions.mjs'
import { fakeStripe } from './pricing-demo-stripe.mjs'

const APP = Number(process.env.PORT || 4047)
const DB = APP + 1
const SECRET = 'pricing-demo-only'
const WEBHOOK_SECRET = 'whsec_pricing_demo'
const { encode } = createRequire(import.meta.url)('next-auth/jwt')

const envFile = ['.env', '.env.local', '.env.development', '.env.development.local'].find((f) => existsSync(f))
if (envFile) {
  console.error(`Stopped: ${envFile} is in this folder, and the demo must not read real settings.`)
  process.exit(1)
}

// ── A small stand-in for Supabase's REST interface ──────────────────
const compare = {
  eq: (a, b) => String(a) === b,
  neq: (a, b) => String(a) !== b,
  gt: (a, b) => String(a) > b,
  gte: (a, b) => String(a) >= b,
  lt: (a, b) => String(a) < b,
  lte: (a, b) => String(a) <= b,
  is: (a, b) => (b === 'null' ? a == null : String(a) === b),
  in: (a, b) => b.slice(1, -1).split(',').map((v) => v.replace(/^"|"$/g, '')).includes(String(a)),
}
function matches(row, params) {
  for (const [column, condition] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns', 'or'].includes(column)) continue
    const negated = condition.startsWith('not.')
    const [, op, value] = condition.slice(negated ? 4 : 0).match(/^(\w+)\.(.*)$/s) || []
    if (compare[op] && compare[op](row[column], value) === negated) return false
  }
  return true
}
const readBody = (request) => new Promise((done) => {
  let text = ''
  request.on('data', (part) => (text += part)).on('end', () => done(text))
})

/** What get_consent_logs and count_consent_logs answer: your own records and your workspace's, newest first. */
const consentLogs = (a) => tables.consent_records.filter((r) =>
  (r.user_id === a.p_user_id || (a.p_team_id && r.team_id === a.p_team_id)) && (!a.p_banner_id || r.banner_id === a.p_banner_id) && (!a.p_consent_id || r.consent_id === a.p_consent_id)
  && (!a.p_date_from || r.recorded_at >= a.p_date_from) && (!a.p_date_to || r.recorded_at <= a.p_date_to) && (!a.p_decision || r.decision === a.p_decision))
const functions = {
  ...planFunctions(() => tables),
  get_consent_logs: (a) => consentLogs(a).sort((x, y) => (x.recorded_at < y.recorded_at ? 1 : -1)).slice(a.p_offset, a.p_offset + a.p_limit),
  get_banners_simple: (a) => tables.SimpleBanners.filter((b) => b.userId === a.user_id),
  // Never full, so the support form can be tried as often as you like.
  check_rate_limit: (a) => [{ allowed: true, remaining: a.p_max_requests, reset_at: new Date(Date.now() + a.p_window_seconds * 1000).toISOString() }],
  count_consent_logs: (a) => consentLogs(a).length,
}

async function rest(request, response, url, text) {
  const send = (status, body) => {
    response.writeHead(status, { 'Content-Type': 'application/json' })
    response.end(body === undefined ? '' : JSON.stringify(body))
  }
  const name = decodeURIComponent(url.pathname.replace('/rest/v1/', ''))
  const body = text ? JSON.parse(text) : null
  if (name.startsWith('rpc/')) return send(200, functions[name.slice(4)]?.(body) ?? null)
  const table = (tables[name] ??= [])
  let rows
  if (request.method === 'POST') {
    // An upsert names the columns that make a row the same one; "ignore" leaves that row alone.
    const same = url.searchParams.get('on_conflict')?.split(',')
    const ignore = request.headers.prefer?.includes('ignore-duplicates')
    rows = [body].flat().map((row) => ({ id: crypto.randomUUID(), ...row }))
    for (const row of rows) {
      const old = same && table.find((r) => same.every((column) => r[column] === row[column]))
      if (!old) table.push(row)
      else if (!ignore) Object.assign(old, row, { id: old.id })
    }
  } else {
    rows = table.filter((row) => matches(row, url.searchParams))
    if (request.method === 'PATCH') rows.forEach((row) => Object.assign(row, body))
    if (request.method === 'DELETE') tables[name] = table.filter((row) => !rows.includes(row))
  }
  const [column, direction] = (url.searchParams.get('order') || '').split(',')[0].split('.')
  if (column) rows = [...rows].sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1) * (direction === 'desc' ? -1 : 1))
  const from = Number(url.searchParams.get('offset') || 0)
  // Like the real one, never more than 1,000 rows at a time.
  if (request.method === 'GET') rows = rows.slice(from, from + Math.min(1000, Number(url.searchParams.get('limit') ?? 1000)))
  if (request.headers.accept?.includes('vnd.pgrst.object')) {
    return rows.length === 1 ? send(200, rows[0]) : send(406, { code: 'PGRST116', message: 'no rows' })
  }
  send(200, rows)
}

// ── Pick an account ─────────────────────────────────────────────────
const picker = () => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Pricing demo</title><style>body{font:16px/1.5 system-ui;max-width:44rem;margin:3rem auto;padding:0 1.25rem}a{color:#0e768c}li{margin:.6rem 0}</style>
<h1>Pricing demo</h1><p>Everything here is made up. Paying is pretend: no card, no money. Emails and the live database are not connected. Restarting the demo undoes everything you bought.</p>
<h2>Without an account</h2><ul><li><a href="http://localhost:${APP}/pricing">Pricing page</a></li><li><a href="http://localhost:${APP}/#pricing">Homepage pricing</a></li></ul>
<h2>Signed in as</h2><ul>${accounts.map((a) => `<li>${a.label}: <a href="/as/${a.id}">usage</a> · <a href="/as/${a.id}?to=/dashboard/billing">billing</a> · <a href="/as/${a.id}?to=/upgrade">upgrade page</a> · <a href="/as/${a.id}?to=/dashboard/analytics">analytics</a> · <a href="/as/${a.id}?to=/dashboard/consent-logs">consent logs</a> · <a href="/as/${a.id}?to=/dashboard">dashboard</a>${tables.User.find((u) => u.id === a.id).planTier.startsWith('business') ? ` · <a href="/report/${a.id}">monthly report email</a>` : ''}</li>`).join('')}</ul>
<p><a href="/as/nobody?to=/pricing">Sign out</a></p>
<h2>Stripe</h2><p>To see the billing page when Stripe can't be reached: <a href="/portal/reach?stripe=down">break it</a> · <a href="/portal/reach?stripe=up">fix it</a></p></html>`

/** Runs the real job for one account, as on the 1st of this month, and shows the email it would have sent. */
const caught = []
const showReport = async (id, response) => {
  const at = `${new Date().toISOString().slice(0, 7)}-01T14:00:00Z`
  tables.plan_notices = (tables.plan_notices || []).filter((n) => n.account_id !== id)
  caught.length = 0
  const failed = await new Promise((done) => execFile('npx', ['vite-node', '--config', 'vitest.config.ts', 'scripts/pricing-demo-report.ts', id, at], {
    env: { ...process.env, ...appEnv },
  }, (error, out, err) => done(error ? String(err || error) : '')))
  const text = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const [mail] = caught
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  response.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Monthly report</title><body style="margin:0;font:15px/1.5 system-ui">
<p style="margin:0;padding:12px 16px;background:#f3f4f6">${failed ? `Failed: <pre>${text(failed)}</pre>` : mail ? `<b>${text(mail.subject)}</b><br>To ${text(mail.to)}, as on the 1st of this month. Only here, the total for the year also has the days since.` : 'No email: this account is not on Business, turned the report off, or has nothing to report.'}</p>
${mail ? mail.html.replaceAll('https://www.cookie-banner.ca', `http://localhost:${APP}`) : ''}</body></html>`)
}

const stripe = fakeStripe({ app: APP, port: DB, secret: WEBHOOK_SECRET, tables, waiting })

createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${DB}`)
  // Where the email package sends to. Nothing leaves this Mac.
  if (url.pathname === '/emails' && request.method === 'POST') {
    caught.push(JSON.parse(await readBody(request)))
    response.writeHead(200, { 'Content-Type': 'application/json' })
    return response.end('{"id":"demo"}')
  }
  if (url.pathname.startsWith('/report/')) return showReport(url.pathname.slice(8), response)
  if (url.pathname.startsWith('/rest/v1/')) return rest(request, response, url, await readBody(request))
  if (/^\/(v1|pay|bill|portal)(\/|$)/.test(url.pathname)) return stripe(request, response, url, await readBody(request))
  if (url.pathname.startsWith('/as/')) {
    const user = tables.User.find((row) => row.id === url.pathname.slice(4))
    const passwordMark = createHash('sha256').update(user?.password || '').digest('hex')
    const token = user && await encode({
      secret: SECRET,
      token: { id: user.id, sub: user.id, name: user.name, email: user.email, planTier: user.planTier, currentTeamId: user.currentTeamId, passwordMark, rememberMe: true, iat: Math.floor(Date.now() / 1000) },
    })
    const to = url.searchParams.get('to') || '/dashboard/usage'
    response.writeHead(302, {
      Location: `http://localhost:${APP}${/^\/[\w/#-]*$/.test(to) ? to : '/'}`,
      'Set-Cookie': `next-auth.session-token=${token || ''}; Path=/; HttpOnly; SameSite=Lax${token ? '' : '; Max-Age=0'}`,
    })
    return response.end()
  }
  response.writeHead(200, { 'Content-Type': 'text/html' })
  response.end(picker())
}).listen(DB, 'localhost')

const appEnv = {
  PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, NODE_ENV: 'development', NEXT_TELEMETRY_DISABLED: '1',
  NEW_PRICING_FROM: process.env.NEW_PRICING_FROM ?? new Date(Date.now() - SWITCHED_ON_DAYS_AGO * 86400_000).toISOString().slice(0, 10),
  NEXTAUTH_URL: `http://localhost:${APP}`, NEXTAUTH_SECRET: SECRET, NEXT_PUBLIC_BASE_URL: `http://localhost:${APP}`,
  NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${DB}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: 'demo', SUPABASE_SERVICE_ROLE_KEY: 'demo',
  STRIPE_SECRET_KEY: 'sk_test_not_a_key', STRIPE_DEMO_PORT: String(DB), STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  STRIPE_PRICE_ANNUAL: 'price_pro_annual', STRIPE_COUPON_LOYALTY: 'loyalty',
  RESEND_API_KEY: 're_demo', RESEND_BASE_URL: `http://localhost:${DB}`,
}
const app = spawn('npx', ['next', 'dev', '-p', String(APP), '-H', 'localhost'], {
  stdio: 'inherit',
  env: appEnv,
})
console.log(`\n  Pricing demo: http://localhost:${DB}  (site on ${APP})\n`)
const stop = () => { app.kill(); process.exit() }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
app.on('exit', stop)
