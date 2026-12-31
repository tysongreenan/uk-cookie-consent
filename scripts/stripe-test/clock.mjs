/**
 * Loaded into the demo and the site by scripts/pricing-demo.mjs when it runs against
 * Stripe's test mode: moves `Date` to the time in STRIPE_TEST_CLOCK_FILE, in milliseconds
 * from now, so the site is on the same day as Stripe's test clocks. Never used elsewhere.
 */
import { readFileSync } from 'node:fs'

const file = process.env.STRIPE_TEST_CLOCK_FILE
if (file) {
  const Real = globalThis.Date
  let offset = 0
  let read = -Infinity
  const shift = () => {
    if (performance.now() - read > 200) {
      read = performance.now()
      try { offset = Number(readFileSync(file, 'utf8')) || 0 } catch { offset = 0 }
    }
    return offset
  }
  const now = () => Real.now() + shift()
  // Next.js copies what Date itself has, so parse and UTC have to be on this one, and it calls it without `new`.
  function Shifted(...given) {
    if (!new.target) return new Real(now()).toString()
    return Reflect.construct(Real, given.length ? given : [now()], new.target)
  }
  Shifted.prototype = Real.prototype
  globalThis.Date = Object.assign(Shifted, { now, parse: Real.parse, UTC: Real.UTC })
}
