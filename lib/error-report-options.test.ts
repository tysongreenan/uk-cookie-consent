import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'fs'
import { afterEach, beforeEach, expect, it } from 'vitest'
import * as Sentry from '@sentry/node'
import { reportOptions } from '@/lib/error-report-options'

let sent: string[] = []

beforeEach(() => {
  sent = []
  Sentry.init({
    ...reportOptions,
    dsn: 'https://abc@example.test/1',
    // Vercel and GitHub set one, which switches on records that a Mac without one never sends.
    release: 'a-release',
    tracesSampleRate: 1,
    enableLogs: true,
    transport: () => ({
      send: async (envelope) => {
        sent.push(JSON.stringify(envelope))
        return {}
      },
      flush: async () => true,
    }),
  })
})

afterEach(async () => {
  await Sentry.close()
})

const PRIVATE = [
  'sam@example.test',
  'sam%40example.test',
  'Pa55-phrase',
  'f'.repeat(64),
  '0b9ff5a4-1111-4222-8333-123456789abc',
  'eyJhbGciOi.payload',
  'typed by a visitor',
  '203.0.113.7',
]
const ADDRESS = `https://db.example.test/rest/v1/User?select=id&email=eq.${PRIVATE[1]}`

async function report() {
  await Sentry.flush()
  return sent.join('\n')
}

function expectClean(text: string) {
  for (const value of PRIVATE) expect(text).not.toContain(value)
}

it('keeps an error report useful and free of what people typed', async () => {
  Sentry.withIsolationScope((scope) => {
    scope.setUser({ id: 'user-1', email: PRIVATE[0], ip_address: PRIVATE[7] })
    scope.setSDKProcessingMetadata({
      normalizedRequest: {
        method: 'POST',
        url: `https://site.test/invite/${PRIVATE[4]}?token=${PRIVATE[3]}`,
        query_string: `token=${PRIVATE[3]}`,
        data: JSON.stringify({ email: PRIVATE[0], password: PRIVATE[2], message: PRIVATE[6] }),
        headers: { cookie: `next-auth.session-token=${PRIVATE[5]}`, authorization: `Bearer ${PRIVATE[5]}` },
      },
    })
    scope.setExtra('form', { password: PRIVATE[2], next: `/api/invitations/${PRIVATE[4]}/accept` })
    scope.addBreadcrumb({ category: 'console', message: `Lookup failed for ${PRIVATE[6]}` })
    scope.addBreadcrumb({ category: 'http', data: { url: ADDRESS, method: 'GET', status_code: 500 } })
    Sentry.captureException(new Error(`Save failed: {"password":"${PRIVATE[2]}"} Failing row contains (1, ${PRIVATE[6]}, ${PRIVATE[3]}).`))
  })

  const text = await report()
  expectClean(text)
  expect(text).toContain('Save failed')
  expect(text).toContain('error-report-options.test.ts')
  expect(text).toContain('https://db.example.test/rest/v1/User')
  expect(text).toContain('user-1')
})

it('keeps performance traces free of them too', async () => {
  Sentry.startSpan({ name: `POST /invite/${PRIVATE[4]}`, attributes: { 'sentry.source': 'url', 'http.target': `/x?token=${PRIVATE[3]}`, 'http.request.header.cookie': PRIVATE[5] } }, () => {
    Sentry.startSpan(
      {
        name: `GET ${ADDRESS}`,
        attributes: { 'http.url': ADDRESS, 'url.query': `email=eq.${PRIVATE[0]}`, 'http.request.body.data': PRIVATE[6], 'http.response.status_code': 200 },
      },
      () => {},
    )
  })

  const text = await report()
  expectClean(text)
  expect(text).toContain('GET https://db.example.test/rest/v1/User')
  expect(text).toContain('"http.response.status_code":200')
})

it('keeps log lines free of them', async () => {
  Sentry.logger.info(`Signed up ${PRIVATE[0]}`, { password: PRIVATE[2], link: `/auth/reset-password?token=${PRIVATE[3]}` })
  const text = await report()
  expectClean(text)
  expect(text).toContain('Signed up')
})

it('cleans the page address in a stack, and copes with very long text', () => {
  const page = `https://site.test/auth/reset-password?token=${PRIVATE[3]}&email=${PRIVATE[0]}`
  const event = reportOptions.beforeSend({
    type: undefined,
    message: 'a'.repeat(500_000),
    extra: { [PRIVATE[0]]: 1 },
    exception: { values: [{ type: 'ReferenceError', value: 'x is not defined', stacktrace: { frames: [{ filename: page, abs_path: page, lineno: 3 }] } }] },
  })
  expectClean(JSON.stringify(event))
  expect(event.exception?.values?.[0].stacktrace?.frames?.[0]).toMatchObject({ filename: 'https://site.test/auth/reset-password?[removed]', lineno: 3 })
}, 1000)

it('leaves ordinary words alone', () => {
  const words = ['Missing key (see docs) in config for banner 12', 'cb_consent_preferences', 're_render_dashboard_table']
  expect(reportOptions.beforeSend({ type: undefined, extra: { words } }).extra).toEqual({ words })
})

it('leaves ids, routes and versions alone', () => {
  const event = reportOptions.beforeSendTransaction({
    type: 'transaction',
    event_id: 'a'.repeat(32),
    release: 'b'.repeat(40),
    transaction: 'POST /api/invitations/[token]/accept',
    contexts: { trace: { trace_id: 'c'.repeat(32), span_id: 'd'.repeat(16), data: { 'http.route': '/api/teams/[teamId]' } } },
  } as Sentry.Event)
  expect(event).toMatchObject({
    release: 'b'.repeat(40),
    transaction: 'POST /api/invitations/[token]/accept',
    contexts: { trace: { trace_id: 'c'.repeat(32), data: { 'http.route': '/api/teams/[teamId]' } } },
  })
})

it('every Sentry setup uses these options, and there is one per runtime', () => {
  for (const file of ['sentry.server.config.ts', 'sentry.edge.config.ts']) {
    const setup = readFileSync(file, 'utf8')
    expect(setup).toContain('...reportOptions')
    expect(setup).not.toMatch(/replayIntegration|includeLocalVariables|sendDefaultPii/)
  }
  expect(readFileSync('sentry.server.config.ts', 'utf8')).toContain("maxIncomingRequestBodySize: 'none'")
  // Nothing in the browser: it would be downloaded on every page.
  expect(existsSync('sentry.client.config.ts')).toBe(false)
  expect(existsSync('instrumentation-client.ts')).toBe(false)
  const browserCode = execSync('git ls-files app components hooks lib', { encoding: 'utf8' })
    .split('\n')
    .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.') && existsSync(file))
    .filter((file) => {
      const code = readFileSync(file, 'utf8')
      // lib/error-report-options.ts takes types only, which are gone once built. Server routes may use it.
      const inBrowser = /^['"]use client['"]/.test(code) || /^(components|hooks)\/|\.tsx$/.test(file)
      return inBrowser && /^import (?!type ).*from ['"]@sentry\/|import\(['"]@sentry\//m.test(code)
    })
  expect(browserCode).toEqual([])
})
