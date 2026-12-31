import { PLAN_ORDER, PLAN_SETTINGS, formatViewsShort, formatViewsTiny, type MeteredPlan } from '@/lib/plan-settings'

export interface TrafficAnswer {
  plan: MeteredPlan
  /** "Business fits" */
  title: string
  /** "up to about 1 million visitors a month." */
  basis: string
}

const LARGEST = PLAN_ORDER[PLAN_ORDER.length - 1]

/** People know their visitors, not their banner views. Why it is one: docs/traffic-estimate.md. */
export const VIEWS_PER_VISITOR = 1

export interface VisitorChoice { value: MeteredPlan | 'unsure'; label: string; answer: TrafficAnswer }

/** What a visitor can tap: one choice per plan limit, then "Not sure". */
export const VISITOR_CHOICES: VisitorChoice[] = [
  ...PLAN_ORDER.map((plan, i): VisitorChoice => {
    const visitors = (of: MeteredPlan) => PLAN_SETTINGS[of].monthlyViews / VIEWS_PER_VISITOR
    return {
      value: plan,
      label: plan === LARGEST ? `Over ${formatViewsTiny(visitors(PLAN_ORDER[i - 1]))}` : `Up to ${formatViewsTiny(visitors(plan))}`,
      answer: { plan, title: `${PLAN_SETTINGS[plan].name} fits`, basis: `up to about ${formatViewsShort(visitors(plan))} visitors a month.` },
    }
  }),
  {
    value: 'unsure',
    label: 'Not sure',
    answer: { plan: 'free', title: `Start on ${PLAN_SETTINGS.free.name}.`, basis: 'We count your real views and email you if you need more.' },
  },
]
