import { execFileSync } from 'child_process'
import { readFileSync } from 'fs'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PLAN_SETTINGS } from './plan-settings'
import { byPricing, NOW } from './pricing-words'

afterEach(() => vi.unstubAllEnvs())

describe('byPricing', () => {
  it("shows today's words until the switch is on", () => {
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect(byPricing('today', 'new')).toBe('today')
    vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
    expect(byPricing('today', 'new')).toBe('new')
  })

  it('takes its numbers from the plan settings', () => {
    expect(NOW.pro).toBe(`$${PLAN_SETTINGS.pro_annual.yearlyUsd} a year`)
    expect(NOW.proFor(3)).toBe(`$${PLAN_SETTINGS.pro_annual.yearlyUsd * 3}`)
    expect(NOW.freeViews).toContain(PLAN_SETTINGS.free.monthlyViews.toLocaleString('en-US'))
  })
})

/** Words that are wrong once the new plans are on sale, wherever a visitor can read them. */
const OUTDATED = [
  /\bone[- ]time\b(?! views)/i,
  /\$99\b(?!\/yr|\/year for 5 sites)/,
  /\bpay once\b/i,
  /\bPro Annual\b/,
  /\bPro Lifetime\b/,
  /\bfree forever\b|\(forever\)|\$0 forever/i,
  /\bunlimited (pages|sites|websites|domains|views|traffic)\b/i,
  /\bper-pageview charges\b/i,
  /\bno (monthly )?subscriptions?\b/i,
  // Plans are sold by the month too.
  /\b(no|without) monthly (\w+ )?(fees?|bills?|subscriptions?)\b/i,
  /\bbilled (once a year|yearly)\b/i,
  /\bown it\b|\bcost you once\b/i,
]

/** A banner is one part of it: no page says the product makes a site compliant. */
const PROMISES = [
  /\b(stay|get|keeps? you|makes? you|is now|fully|100%) (GDPR |CCPA |PIPEDA )?compliant\b/i,
  /\b(GDPR|CCPA|PIPEDA|Law 25)[- ]compliant (cookie|banner|privacy)|\bcompliant (cookie )?banner(?!s$)/i,
  /\b(full|complete|automatic|instant|enterprise-grade|pre-configured) (GDPR |CCPA |PIPEDA )?(cookie )?compliance\b(?! required)/i,
  /\b(GDPR|CCPA|PIPEDA)( (and|&|or) (GDPR|CCPA|PIPEDA))? compliant\.?$/i,
  /\b(banner|solution) meets\b/i,
]
/** Same words, no promise. All lowercase is a list of search terms. */
const NO_PROMISE = /^[a-z0-9 ,]+$|compliance checklist|not make|does not|cannot guarantee|not automatic|Will |Is this|need a GDPR-compliant|Non-compliant|not GDPR-compliant|provides tools and services/

/** Files with old words that are right to keep, and why. */
const KEEP: Record<string, string> = {
  'app/changelog/page.tsx': 'history',
  'app/pricing/page.tsx': 'the page before the switch; it returns the new one first',
  'app/upgrade/page.tsx': 'the page before the switch',
  'app/upgrade/success/page.tsx': 'the page before the switch',
  'app/privacy/page.tsx': 'another product, the browser extension',
  'components/landing/v2/pricing-section.tsx': 'the section before the switch; it returns the new one first',
  'components/dashboard/upgrade-prompt.tsx': 'the prompt before the switch; it returns the new one first',
  'components/faq/cookie-banner-faq.tsx': 'not on any page',
  'components/landing/product-description.tsx': 'not on any page',
  'lib/dispute-evidence.ts': 'names what was sold in the past',
  'lib/upgrade-success.ts': 'the page before the switch',
  'lib/plan-restrictions.ts': 'plan names in code',
  'lib/stripe-plans.ts': 'a message for our logs',
}

/** What competitors sell, in our comparison tables. */
const COMPETITORS = /^Cookiebot pricing ranges|^At the enterprise level, CookieYes|Cookiebot Enterprise|CookieYes Ultimate|^Unlimited domains$/

/** Every piece of text in a file that can show while the new pricing is on. */
function shownWithNewPlans(file: string): { text: string; line: number }[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const found: { text: string; line: number }[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) return
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'byPricing') return visit(node.arguments[1])
    if (ts.isConditionalExpression(node) && node.condition.getText(source) === 'newPricingOn()') return visit(node.whenTrue)
    if (ts.isBinaryExpression(node) && node.left.getText(source) === '!newPricingOn()') return
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      const text = node.text.replace(/\s+/g, ' ').trim()
      if (text) found.push({ text, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1 })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

const listed = () =>
  execFileSync('git', ['ls-files', 'app', 'components', 'lib'], { encoding: 'utf8' }).split('\n').filter((file) => /\.tsx?$/.test(file))

describe('public copy with the new pricing on', () => {
  it('has no old price, plan name or promise left', () => {
    const files = listed().filter((file) => !/\.test\.|^app\/api\/|^app\/admin\//.test(file) && !(file in KEEP))
    expect(files.length).toBeGreaterThan(200)
    const left = files.flatMap((file) =>
      shownWithNewPlans(file)
        .filter(({ text }) => !COMPETITORS.test(text) && OUTDATED.some((words) => words.test(text)))
        .map(({ text, line }) => `${file}:${line} ${text.slice(0, 160)}`))
    expect(left).toEqual([])
  }, 30_000)

  it('never promises compliance', () => {
    const files = listed().filter((file) => !/\.test\.|^app\/api\/|^app\/admin\/|^lib\/banner-|^lib\/privacy-policy\//.test(file) && !(file in KEEP))
    const left = files.flatMap((file) =>
      shownWithNewPlans(file)
        .filter(({ text }) => !NO_PROMISE.test(text) && PROMISES.some((words) => words.test(text)))
        .map(({ text, line }) => `${file}:${line} ${text.slice(0, 160)}`))
    expect(left).toEqual([])
  }, 30_000)

  it('only skips files that still exist', () => {
    const all = listed()
    expect(Object.keys(KEEP).filter((file) => !all.includes(file))).toEqual([])
  })
})
