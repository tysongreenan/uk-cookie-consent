/**
 * The consent records as a CSV file: the same records and the same details as the Consent
 * Logs page, newest first. Read a page at a time and sent on as it comes, so neither the
 * database nor the server ever holds the whole file.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAccessibleUserIds } from '@/lib/banner-access'
import { csvRow } from '@/lib/csv'
import { canAccessFeature } from '@/lib/plan-restrictions'
import { allRows, usageViewer } from '@/lib/plan-usage'
import type { PlanTier } from '@/types'

type Db = Pick<SupabaseClient, 'from'>

/** Also the most the database hands out at a time. */
const PAGE = 1000
/** One file stops here. A day on the biggest plan has fewer. */
export const MAX_RECORDS = 250_000
/** Or here: the server gets 300 seconds. */
const MAX_MS = 240_000
/** How the last line of a file starts when it isn't everything. The page looks for it. */
export const CUT_MARK = 'NOT ALL RECORDS'

export interface ExportScope { userId: string; teamId: string | null }

/**
 * May this person download, and what? The plan is the workspace owner's, and of the members
 * only the owner and admins may. Read from the database: a session can hold an old workspace or role.
 * The scope is that of the Consent Logs page: their own records and those of the open workspace.
 */
export async function exportAccess(supabase: Db, userId: string): Promise<{ access: 'yes' | 'plan' | 'role'; scope?: ExportScope }> {
  const viewer = await usageViewer(supabase, userId)
  const { data: account, error } = await supabase.from('User').select('planTier').eq('id', viewer.accountId).single()
  if (error || !account) throw new Error(error?.message || 'account not found')
  if (!canAccessFeature((account.planTier || 'free') as PlanTier, 'hasConsentExport')) return { access: 'plan' }
  if (viewer.access === 'none') return { access: 'role' }

  const { data: user, error: userError } = await supabase.from('User').select('currentTeamId').eq('id', userId).single()
  if (userError) throw new Error(userError.message)
  const teamId: string | null = user?.currentTeamId || null
  if (!teamId) return { access: 'yes', scope: { userId, teamId: null } }
  const [{ data: team, error: teamError }, { data: member, error: memberError }] = await Promise.all([
    supabase.from('Team').select('owner_id').eq('id', teamId).maybeSingle(),
    supabase.from('TeamMember').select('role').eq('team_id', teamId).eq('user_id', userId).maybeSingle(),
  ])
  if (teamError || memberError) throw new Error((teamError || memberError)!.message)
  // Removed from the workspace, but still pointing at it: only their own records.
  return { access: 'yes', scope: { userId, teamId: team && (team.owner_id === userId || member) ? teamId : null } }
}

interface ConsentRecord {
  id: string
  banner_id: string
  consent_id: string
  recorded_at: string
  decision: string
  categories: Record<string, boolean> | null
  country: string | null
  page_path: string | null
}

/**
 * Records of one owner or workspace, newest first. Each page starts at the time the last one
 * ended, so page 200 costs the database as little as page 1.
 */
async function* newestFirst(supabase: Db, whose: ['user_id' | 'team_id', string], filters: ExportFilters): AsyncGenerator<ConsentRecord> {
  let until = filters.to
  let seen = new Set<string>()
  for (;;) {
    const read = () => {
      let query = supabase.from('consent_records')
        .select('id, banner_id, consent_id, recorded_at, decision, categories, country, page_path')
        .eq(whose[0], whose[1]).lte('recorded_at', until)
      if (filters.from) query = query.gte('recorded_at', filters.from)
      if (filters.bannerId) query = query.eq('banner_id', filters.bannerId)
      return query.order('recorded_at', { ascending: false }).limit(PAGE)
    }
    let { data, error } = await read()
    if (error) ({ data, error } = await read())
    if (error) throw new Error(error.message)
    const rows = (data || []) as ConsentRecord[]
    const fresh = rows.filter((row) => !seen.has(row.id))
    // Nothing new: the end, unless a full page of one single moment hides what comes after.
    if (!fresh.length) {
      if (rows.length >= PAGE) throw new Error('too many records at one moment')
      return
    }
    yield* fresh
    const last = rows[rows.length - 1].recorded_at
    // The next page starts with this moment again, so remember which of its records went out.
    seen = new Set(rows.filter((row) => row.recorded_at === last).map((row) => row.id).concat(last === until ? Array.from(seen) : []))
    until = last
  }
}

/** Their own records and the workspace's are two sorted lists that overlap. One sorted list, each record once. */
async function* merged(lists: AsyncGenerator<ConsentRecord>[]): AsyncGenerator<ConsentRecord> {
  const heads = await Promise.all(lists.map((list) => list.next()))
  let moment = ''
  let sent = new Set<string>()
  for (;;) {
    let pick = -1
    heads.forEach((head, i) => {
      if (!head.done && (pick < 0 || Date.parse(head.value.recorded_at) > Date.parse((heads[pick].value as ConsentRecord).recorded_at))) pick = i
    })
    if (pick < 0) return
    const record = heads[pick].value as ConsentRecord
    heads[pick] = await lists[pick].next()
    // To the second: two lists can order one millisecond differently.
    const second = record.recorded_at.slice(0, 19)
    if (second !== moment) [moment, sent] = [second, new Set()]
    if (sent.has(record.id)) continue
    sent.add(record.id)
    yield record
  }
}

export interface ExportFilters {
  /** Times, both included. */
  from: string | null
  to: string
  bannerId: string | null
}

const DECISIONS: Record<string, string> = { accept: 'Accept', reject: 'Reject', custom: 'Custom' }
const HEADER = ['Consent ID', 'Time (UTC)', 'Decision', 'Allowed', 'Not allowed', 'Country', 'Page', 'Banner']
const named = (categories: ConsentRecord['categories'], on: boolean) =>
  Object.entries(categories || {}).filter(([, allowed]) => Boolean(allowed) === on).map(([name]) => name).join(' + ')

/** The file, in pieces of about a page. */
export async function* consentCsv(supabase: SupabaseClient, scope: ExportScope, filters: ExportFilters, limits = { records: MAX_RECORDS, ms: MAX_MS }): AsyncGenerator<string> {
  const began = Date.now()
  // Names of the banners this person can pick on the page. A deleted banner has none.
  const makers = await getAccessibleUserIds(supabase, scope.userId, scope.teamId)
  const banners = await allRows<{ id: string; name: string | null }>((a, b) => supabase.from('SimpleBanners').select('id, name').in('userId', makers).order('id').range(a, b))
  const names = new Map(banners.map((banner) => [banner.id, banner.name]))

  const lists = [newestFirst(supabase, ['user_id', scope.userId], filters)]
  if (scope.teamId) lists.push(newestFirst(supabase, ['team_id', scope.teamId], filters))

  // The mark in front makes Excel read accents right.
  let piece = `\uFEFF${csvRow(HEADER)}`
  let count = 0
  let last = ''
  for await (const record of merged(lists)) {
    if (count >= limits.records || Date.now() - began > limits.ms) {
      const day = last.slice(0, 10)
      yield piece + csvRow([`${CUT_MARK}: this file stops at ${day}. For older ones, download again with ${day} as the last day.`])
      return
    }
    last = record.recorded_at
    piece += csvRow([
      record.consent_id, new Date(record.recorded_at).toISOString().replace('T', ' ').slice(0, 19), DECISIONS[record.decision] ?? record.decision,
      named(record.categories, true), named(record.categories, false),
      record.country === 'unknown' ? '' : record.country, record.page_path, names.get(record.banner_id),
    ])
    if (++count % PAGE === 0) {
      yield piece
      piece = ''
    }
  }
  yield piece
}
