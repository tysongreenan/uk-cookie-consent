/**
 * Runs the cases in cases.mjs against Stripe's test mode and the real site code.
 *
 *   1. STRIPE_TEST_KEY_FILE=... node scripts/stripe-test/proxy.mjs
 *   2. STRIPE_TEST=manual STRIPE_TEST_CLOCK_FILE=/tmp/clock PORT=4077 node scripts/pricing-demo.mjs
 *   3. STRIPE_TEST_CLOCK_FILE=/tmp/clock PORT=4077 node scripts/stripe-test/run.mjs [words from the names]
 *
 * Without words, all of them. One run at a time: the made-up calendar belongs to the run.
 */
import { writeFileSync } from 'node:fs'
import { casesFor } from './cases.mjs'
import { openWorld } from './world.mjs'

const clockFile = process.env.STRIPE_TEST_CLOCK_FILE
if (!clockFile) throw new Error('STRIPE_TEST_CLOCK_FILE is not set')
const world = await openWorld({ app: Number(process.env.PORT || 4077), clockFile })
const words = process.argv.slice(2)
const chosen = Object.entries(casesFor(world)).filter(([name]) => !words.length || words.some((word) => name.includes(word)))
const began = Date.now()
const results = await world.runCases(chosen)
// An error is fine when the event worked when it came again.
const refused = world.log.filter((e) => e.status !== 200 && !world.log.some((other) => other.id === e.id && other.status === 200))
if (refused.length) console.log('Events the site never took:', refused.map((e) => `${e.type} ${e.status}`))
if (process.env.STRIPE_TEST_OUT) writeFileSync(process.env.STRIPE_TEST_OUT, JSON.stringify({ results, log: world.log }, null, 1))
await world.close()
writeFileSync(clockFile, '0')
console.log(`${results.filter((r) => r.passed).length} of ${results.length} passed in ${Math.round((Date.now() - began) / 1000)} s`)
process.exit(results.every((r) => r.passed) && !refused.length ? 0 : 1)
