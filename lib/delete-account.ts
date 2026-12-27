import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { deleteAccountOwnedRows } from '@/lib/delete-account-data'

type DeleteAccountResult = { error?: string; status?: number }

/** Statuses a subscription never comes back from, so it can't be charged again. */
const ENDED: Stripe.Subscription.Status[] = ['canceled', 'incomplete_expired']

const NOTHING_DELETED = 'Something went wrong on our side, so nothing was deleted. Please try again.'
const TEAMMATES_LEFT =
  'Other people are still in your workspace and would lose it. Remove them in Team Settings first, then delete your account.'
const PLAN_NOT_CANCELLED =
  "We couldn't cancel your plan, so nothing was deleted. Please try again, or email support@cookie-banner.ca."
const STOPPED_AFTER_PLAN =
  "Your plan is cancelled, but we couldn't finish deleting your account. Please try again, or email support@cookie-banner.ca."

/**
 * Deletes one person's account. Every step has to work before the next one starts:
 *
 * 1. Look up everything the later steps need, while nothing has changed yet.
 * 2. Stop if other people are still in a workspace this person owns. The database
 *    deletes a workspace with its owner, and teammates get their paid features from it.
 * 3. Cancel the yearly plan this person pays for, so there is no next charge.
 * 4. Delete the banners, then the account.
 *
 * The plan comes from the person's own row. Never use the plan in the session for
 * this: a teammate's session shows the plan their workspace owner pays for.
 */
export async function deleteAccount(
  supabase: SupabaseClient,
  userId: string,
  {
    getStripe,
    clearBannerCache,
  }: {
    /** Only called when there is a plan to cancel. */
    getStripe: () => Pick<Stripe, 'subscriptions'>
    clearBannerCache: (bannerId: string) => Promise<void>
  },
): Promise<DeleteAccountResult> {
  const [person, ownedTeams, banners] = await Promise.all([
    supabase.from('User').select('stripeSubscriptionId').eq('id', userId).single(),
    supabase.from('Team').select('id').eq('owner_id', userId),
    supabase.from('SimpleBanners').select('id').eq('userId', userId),
  ])
  const lookupError = person.error || ownedTeams.error || banners.error
  if (lookupError) {
    console.error('[DELETE ACCOUNT] Lookup failed, nothing deleted:', lookupError.message)
    return { error: NOTHING_DELETED, status: 500 }
  }

  const teamIds = (ownedTeams.data ?? []).map((team) => team.id)
  if (teamIds.length > 0) {
    const teammates = await supabase
      .from('TeamMember')
      .select('user_id')
      .in('team_id', teamIds)
      .neq('user_id', userId)
      .limit(1)
    if (teammates.error) {
      console.error('[DELETE ACCOUNT] Lookup failed, nothing deleted:', teammates.error.message)
      return { error: NOTHING_DELETED, status: 500 }
    }
    if (teammates.data.length > 0) {
      return { error: TEAMMATES_LEFT, status: 409 }
    }
  }

  // Lifetime plans and plans we set up by hand have no subscription, so nothing to cancel.
  const subscriptionId = person.data?.stripeSubscriptionId as string | null | undefined
  if (subscriptionId) {
    try {
      const { subscriptions } = getStripe()
      // The id stays on the row after a plan ends, and Stripe refuses to cancel it twice.
      const { status } = await subscriptions.retrieve(subscriptionId)
      if (!ENDED.includes(status)) await subscriptions.cancel(subscriptionId)
    } catch (error) {
      console.error(
        '[DELETE ACCOUNT] Plan not cancelled, nothing deleted:',
        error instanceof Error ? error.message : error,
      )
      return { error: PLAN_NOT_CANCELLED, status: 502 }
    }
  }

  const { error } = await deleteAccountOwnedRows(supabase, userId)
  // Also when that stopped halfway: the banners go first, so they may be gone already.
  await Promise.all((banners.data ?? []).map((banner) => clearBannerCache(banner.id)))
  if (error) {
    return { error: subscriptionId ? STOPPED_AFTER_PLAN : error, status: 500 }
  }
  return {}
}
