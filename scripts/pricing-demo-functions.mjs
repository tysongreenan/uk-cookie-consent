/**
 * What the functions in supabase/migrations/20261230000003_plan_usage.sql do, on plain
 * lists: for the demo and for tests that follow an account through several steps. The
 * real ones are tested against Postgres in lib/plan-usage.db.test.ts, and one test there
 * checks that these give the same answers.
 */
const DAY = 86_400_000
const isoDay = (date) => date.toISOString().slice(0, 10)
const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

/** @param {() => Record<string, any[]>} getTables @param {() => Date} now @returns {Record<string, (a: any) => any>} */
export function planFunctions(getTables, now = () => new Date()) {
  const rowFor = (table, key, fresh) => {
    const rows = (getTables()[table] ??= [])
    let row = rows.find((r) => Object.entries(key).every(([k, v]) => r[k] === v))
    if (!row) rows.push((row = { ...key }))
    for (const [k, v] of Object.entries(fresh)) row[k] ??= v
    return row
  }
  const stamp = () => now().toISOString()
  const account = (id) => rowFor('view_accounts', { account_id: id }, { topup_balance: 0, limits_apply_from: null, starter_from: null, year_anchor: null, free_from: null })
  const period = (id, kind, starts_on, ends_on, plan) =>
    rowFor('view_periods', { account_id: id, kind, starts_on }, { ends_on, views: 0, plan_views: plan, allowance: plan, topup_used: 0, waived: 0, waived_by_move: 0, ran_out_at: null, stops_at: null, updated_at: stamp() })
  const noStops = (id) => (getTables().view_periods ??= []).filter((m) => m.account_id === id).forEach((m) => (m.stops_at = null))
  const waive = (m) => { if (m.ran_out_at) Object.assign(m, { waived: Math.max(m.views - m.allowance - m.topup_used, m.waived), ran_out_at: null, stops_at: null }) }

  return {
    settle_view_usage(a) {
      const acct = account(a.p_account_id)
      const m = period(a.p_account_id, a.p_kind, a.p_starts_on, a.p_ends_on, a.p_plan_views)
      m.views = Math.max(a.p_views, 0)
      const over = a.p_enforce ? Math.max(m.views - m.allowance - m.waived, 0) : 0
      const used = Math.min(over, m.topup_used + (m.ends_on > isoDay(now()) ? acct.topup_balance : 0))
      acct.topup_balance += m.topup_used - used
      m.topup_used = used
      m.ran_out_at = over > used ? m.ran_out_at ?? stamp() : null
      if (!m.ran_out_at) m.stops_at = null
      m.updated_at = stamp()
      return m
    },
    start_view_year(a) {
      account(a.p_account_id).year_anchor = a.p_starts_on
      noStops(a.p_account_id)
      Object.assign(period(a.p_account_id, 'year', a.p_starts_on, a.p_ends_on, a.p_plan_views), { ends_on: a.p_ends_on, plan_views: a.p_plan_views, allowance: a.p_plan_views })
      return null
    },
    move_view_plan(a) {
      account(a.p_account_id)
      const m = period(a.p_account_id, 'year', a.p_starts_on, a.p_ends_on, a.p_from_views)
      if (m.plan_views === a.p_to_views) return 0
      const total = days(m.starts_on, m.ends_on)
      const exact = ((a.p_to_views - m.plan_views) * Math.min(Math.max(days(a.p_day, m.ends_on), 0), total)) / total
      const added = Math.sign(exact) * Math.round(Math.abs(exact))
      const allowance = Math.max(m.allowance + added, 0)
      if (added > 0) {
        waive(m)
        const back = Math.min(m.waived_by_move || 0, added, m.waived)
        Object.assign(m, { waived: m.waived - back, waived_by_move: (m.waived_by_move || 0) - back })
      }
      if (added < 0) {
        const waived = Math.max(Math.min(m.views, m.allowance + m.waived) - allowance, m.waived)
        Object.assign(m, { waived, waived_by_move: (m.waived_by_move || 0) + waived - m.waived })
      }
      Object.assign(m, { plan_views: a.p_to_views, allowance })
      return added
    },
    note_view_year(a) {
      account(a.p_account_id).year_anchor = a.p_anchor
      const years = (getTables().view_periods ??= []).filter((m) => m.account_id === a.p_account_id && m.kind === 'year').sort((x, y) => (x.starts_on < y.starts_on ? 1 : -1))
      const off = years[0] ? Math.abs(days(years[0].starts_on, a.p_starts_on)) : 0
      if (off >= 1 && off <= 31 && !years.some((m) => m.starts_on === a.p_starts_on)) Object.assign(years[0], { starts_on: a.p_starts_on, ends_on: a.p_ends_on })
      return null
    },
    start_view_free(a) {
      const acct = account(a.p_account_id)
      if (!acct.free_from || acct.free_from < a.p_day) acct.free_from = a.p_day
      noStops(a.p_account_id)
      return null
    },
    credit_view_topup(a) {
      const topups = (getTables().view_topups ??= [])
      if (topups.some((t) => t.stripe_session_id === a.p_session_id)) return false
      topups.push({ id: crypto.randomUUID(), account_id: a.p_account_id, stripe_session_id: a.p_session_id, stripe_payment_intent_id: a.p_payment_intent_id, views: a.p_views, amount_cents: a.p_amount_cents, currency: a.p_currency, views_taken_back: 0, created_at: stamp() })
      account(a.p_account_id).topup_balance += a.p_views
      const m = (getTables().view_periods ??= []).find((r) => r.account_id === a.p_account_id && r.kind === a.p_kind && r.starts_on === a.p_starts_on)
      if (m) waive(m)
      return true
    },
    take_back_view_topup(a) {
      const t = (getTables().view_topups ??= []).find((r) => r.stripe_payment_intent_id === a.p_payment_intent_id)
      if (!t) return null
      const target = Math.min(t.views, Math.floor((t.views * a.p_refunded_cents) / Math.max(a.p_charged_cents, 1)))
      if (target <= t.views_taken_back) return t.account_id
      const acct = account(t.account_id)
      const [m] = (getTables().view_periods ??= []).filter((r) => r.account_id === t.account_id).sort((x, y) => (x.starts_on < y.starts_on ? 1 : x.starts_on > y.starts_on ? -1 : x.updated_at < y.updated_at ? 1 : -1))
      const back = target - t.views_taken_back
      const short = m ? Math.min(Math.max(back - acct.topup_balance, 0), m.topup_used) : 0
      if (m) Object.assign(m, { waived: m.waived + short, topup_used: m.topup_used - short })
      acct.topup_balance = Math.max(acct.topup_balance - back, 0)
      t.views_taken_back = target
      return t.account_id
    },
    claim_plan_notice(a) {
      const notices = (getTables().plan_notices ??= [])
      const old = notices.find((n) => n.account_id === a.p_account_id && n.kind === a.p_kind && n.period === a.p_period)
      if (!old) notices.push({ account_id: a.p_account_id, kind: a.p_kind, period: a.p_period, claimed_at: stamp(), sent_at: null })
      else if (old.sent_at || now() - Date.parse(old.claimed_at) <= 3_600_000) return false
      else old.claimed_at = stamp()
      return true
    },
  }
}
