/**
 * Opens this checkout with the new pricing switched on and made-up accounts.
 *
 *   node scripts/pricing-demo.mjs        then open http://localhost:4048
 *
 * Nothing real is behind it: the database is a list in this file's memory, there is
 * no email key, and paying goes to a pretend page (pricing-demo-stripe.mjs). It refuses to start next to an env
 * file, so it can't pick up live settings by accident.
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { accounts, tables } from './pricing-demo-data.mjs'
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

/** What the functions in supabase/migrations/20261230000003_plan_usage.sql do, for one person clicking. */
const rowFor = (table, key, fresh) => {
  const rows = (tables[table] ??= [])
  let row = rows.find((r) => Object.entries(key).every(([k, v]) => r[k] === v))
  if (!row) rows.push((row = { ...key, ...fresh }))
  return row
}
const account = (id) => rowFor('view_accounts', { account_id: id }, { topup_balance: 0, limits_apply_from: null })
const monthRow = (id, month) => rowFor('view_usage_months', { account_id: id, month }, { views: 0, allowance: 0, topup_used: 0, waived: 0, ran_out_at: null, stops_at: null })
const functions = {
  settle_view_usage(a) {
    const acct = account(a.p_account_id)
    const m = monthRow(a.p_account_id, a.p_month)
    m.views = a.p_views
    m.allowance = Math.max(m.allowance, a.p_allowance)
    const over = a.p_enforce ? Math.max(m.views - m.allowance - m.waived, 0) : 0
    const used = Math.min(over, m.topup_used + acct.topup_balance)
    acct.topup_balance += m.topup_used - used
    m.topup_used = used
    m.ran_out_at = over > used ? m.ran_out_at ?? new Date().toISOString() : null
    if (!m.ran_out_at) m.stops_at = null
    return m
  },
  credit_view_topup(a) {
    if (tables.view_topups.some((t) => t.stripe_session_id === a.p_session_id)) return false
    tables.view_topups.push({ id: crypto.randomUUID(), account_id: a.p_account_id, stripe_session_id: a.p_session_id, stripe_payment_intent_id: a.p_payment_intent_id, views: a.p_views, amount_cents: a.p_amount_cents, currency: a.p_currency, views_taken_back: 0, created_at: new Date().toISOString() })
    account(a.p_account_id).topup_balance += a.p_views
    const m = monthRow(a.p_account_id, a.p_month)
    if (m.ran_out_at) Object.assign(m, { waived: Math.max(m.views - m.allowance - m.topup_used, m.waived), ran_out_at: null, stops_at: null })
    return true
  },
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
    rows = [body].flat().map((row) => ({ id: crypto.randomUUID(), ...row }))
    table.push(...rows)
  } else {
    rows = table.filter((row) => matches(row, url.searchParams))
    if (request.method === 'PATCH') rows.forEach((row) => Object.assign(row, body))
    if (request.method === 'DELETE') tables[name] = table.filter((row) => !rows.includes(row))
  }
  const [column, direction] = (url.searchParams.get('order') || '').split(',')[0].split('.')
  if (column) rows = [...rows].sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1) * (direction === 'desc' ? -1 : 1))
  const from = Number(url.searchParams.get('offset') || 0)
  if (url.searchParams.has('limit')) rows = rows.slice(from, from + Number(url.searchParams.get('limit')))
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
<h2>Signed in as</h2><ul>${accounts.map((a) => `<li>${a.label}: <a href="/as/${a.id}">usage</a> · <a href="/as/${a.id}?to=/upgrade">upgrade page</a> · <a href="/as/${a.id}?to=/dashboard">dashboard</a></li>`).join('')}</ul>
<p><a href="/as/nobody?to=/pricing">Sign out</a></p></html>`

const stripe = fakeStripe({ app: APP, secret: WEBHOOK_SECRET, tables })

createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${DB}`)
  if (url.pathname.startsWith('/rest/v1/')) return rest(request, response, url, await readBody(request))
  if (/^\/(v1|pay|portal)(\/|$)/.test(url.pathname)) return stripe(request, response, url, await readBody(request))
  if (url.pathname.startsWith('/as/')) {
    const user = tables.User.find((row) => row.id === url.pathname.slice(4))
    const passwordMark = createHash('sha256').update('').digest('hex')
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

const app = spawn('npx', ['next', 'dev', '-p', String(APP), '-H', 'localhost'], {
  stdio: 'inherit',
  env: {
    PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, NODE_ENV: 'development', NEXT_TELEMETRY_DISABLED: '1',
    NEW_PRICING_FROM: process.env.NEW_PRICING_FROM ?? new Date(Date.now() - 45 * 86400_000).toISOString().slice(0, 10),
    NEXTAUTH_URL: `http://localhost:${APP}`, NEXTAUTH_SECRET: SECRET, NEXT_PUBLIC_BASE_URL: `http://localhost:${APP}`,
    NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${DB}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: 'demo', SUPABASE_SERVICE_ROLE_KEY: 'demo',
    STRIPE_SECRET_KEY: 'sk_test_not_a_key', STRIPE_DEMO_PORT: String(DB), STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    STRIPE_PRICE_ANNUAL: 'price_pro_annual', STRIPE_COUPON_LOYALTY: 'loyalty',
  },
})
console.log(`\n  Pricing demo: http://localhost:${DB}  (site on ${APP})\n`)
const stop = () => { app.kill(); process.exit() }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
app.on('exit', stop)
