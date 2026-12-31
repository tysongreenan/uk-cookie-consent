/**
 * Stands between this computer and Stripe's TEST mode, so that the key is in one place only:
 * the memory of this process. The site, the demo and the test run talk to this port with a
 * word that is not a key. Takes sk_test_ and rk_test_ keys and nothing else.
 *
 *   STRIPE_TEST_KEY_FILE=/path/to/file node scripts/stripe-test/proxy.mjs
 *   STRIPE_TEST=1 PORT=4077 node scripts/pricing-demo.mjs      then http://localhost:4078
 */
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import Stripe from 'stripe'
import { NOT_A_KEY, PROXY_PORT, testKey } from './settings.mjs'
import { setUpTestAccount } from './setup.mjs'

let key
try {
  key = testKey(readFileSync(process.env.STRIPE_TEST_KEY_FILE || '/dev/null', 'utf8'))
} catch (error) {
  console.error(`Stopped: ${error.message}`)
  process.exit(1)
}

const ids = await setUpTestAccount(new Stripe(key, { apiVersion: '2025-09-30.clover' })).catch((error) => {
  // Stripe's own message can hold a part of the key.
  console.error(`Stopped: ${String(error.message).replace(/[sr]k_\w+(\*+\w+)?/g, '(key)')}`)
  process.exit(1)
})
console.log('Test account ready:', ids)

// Stripe takes 25 requests a second in test mode. Everyone waits in one line here, so no case fails over that.
const GAP_MS = 1000 / 20
let free = 0
const turn = () => {
  free = Math.max(free + GAP_MS, Date.now())
  return new Promise((go) => setTimeout(go, free - Date.now()))
}

const PASS_ON = ['content-type', 'stripe-version', 'idempotency-key']
createServer(async (request, response) => {
  // A web page can send a form here, but not with this header. Nor can one that points its own name at this computer.
  if (request.headers.host !== `localhost:${PROXY_PORT}`) return response.writeHead(403).end()
  if (request.headers.authorization !== `Bearer ${NOT_A_KEY}`) return response.writeHead(401).end()
  if (request.url === '/ids') return response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(ids))
  if (!request.url.startsWith('/v1/')) return response.writeHead(404).end()
  const parts = []
  for await (const part of request) parts.push(part)
  try {
    const send = async () => (await turn(), fetch(new URL(request.url, 'https://api.stripe.com'), {
      method: request.method,
      headers: { Authorization: `Bearer ${key}`, ...Object.fromEntries(PASS_ON.flatMap((name) => (request.headers[name] ? [[name, request.headers[name]]] : []))) },
      body: parts.length ? Buffer.concat(parts) : undefined,
    }))
    let answer = await send()
    // Some kinds of requests have a lower limit of their own.
    for (let tries = 0; answer.status === 429 && tries < 5; tries++) {
      await new Promise((go) => setTimeout(go, 500 * 2 ** tries))
      answer = await send()
    }
    response.writeHead(answer.status, { 'Content-Type': 'application/json', 'Request-Id': answer.headers.get('request-id') || '', 'Stripe-Version': answer.headers.get('stripe-version') || '' })
    response.end(Buffer.from(await answer.arrayBuffer()))
  } catch {
    response.writeHead(502, { 'Content-Type': 'application/json' }).end('{"error":{"type":"api_error","message":"Stripe could not be reached"}}')
  }
}).listen(PROXY_PORT, 'localhost', () => console.log(`Stripe test mode on port ${PROXY_PORT}`))
