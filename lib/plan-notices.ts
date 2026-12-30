/** Sends each plan email at most once per account, kind and period (plan_notices). */
import type { SupabaseClient } from '@supabase/supabase-js'
import { parseTime } from '@/lib/usage-math'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

/**
 * Sends one notice at most once. Claimed first, so two runs can't both send it; given
 * back when it didn't leave, so next hour tries again. Returns how many were sent.
 * Marked right after it left: what follows from it can fail without sending it again.
 * 'nothing' means there was nothing to say after all; it is marked too, so nobody looks again.
 */
export async function once(supabase: Db, account_id: string, kind: string, period: string, send: () => Promise<boolean | 'nothing'>, after?: () => Promise<void>): Promise<number> {
  const { data: mine, error } = await supabase.rpc('claim_plan_notice', { p_account_id: account_id, p_kind: kind, p_period: period })
  if (error) throw new Error(error.message)
  if (!mine) return 0
  const notice = () => ({ account_id, kind, period })
  const sent = await send()
  if (sent) {
    const mark = () => supabase.from('plan_notices').update({ sent_at: new Date().toISOString() }).match(notice())
    const { error: markError } = (await mark()).error ? await mark() : { error: null }
    if (markError) throw new Error(markError.message)
    if (sent === 'nothing') return 0
    await after?.()
    return 1
  }
  const { error: giveBackError } = await supabase.from('plan_notices').delete().match(notice()).is('sent_at', null)
  if (giveBackError) throw new Error(giveBackError.message)
  throw new Error(`"${kind}" email for account ${account_id} was not sent`)
}

/** When a notice left, or null. Lets the next hour finish what should have followed from it. */
export async function sentAt(supabase: Db, account_id: string, kind: string, period: string): Promise<Date | null> {
  const { data, error } = await supabase.from('plan_notices').select('sent_at').match({ account_id, kind, period }).maybeSingle()
  if (error) throw new Error(error.message)
  return parseTime(data?.sent_at)
}
