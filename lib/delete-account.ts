import { YEARLY_PLANS, billedBy } from '@/lib/plan-settings'
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { deleteAccountOwnedRows } from '@/lib/delete-account-data'

type DeleteAccountResult = { error?: string; status?: number }
type GetStripe = () => Pick<Stripe, 'subscriptions'>

/** Statuses a subscription never comes back from, so it can't be charged again. */
const ENDED: Stripe.Subscription.Status[] = ['canceled', 'incomplete_expired']

const TRY_AGAIN = 'Please try again, or email support@cookie-banner.ca.'
// "This time", because an earlier try may have stopped halfway.
const NOTHING_DELETED = `Something went wrong on our side, so nothing was deleted this time. ${TRY_AGAIN}`
const TEAMMATES_LEFT =
  'Other people are still in your workspace and would lose it. Remove them in Team Settings first, then delete your account.'
const planNotFound = (period: 'month' | 'year') =>
  `We couldn't find your ${period}ly plan to cancel it, so nothing was deleted. Please email support@cookie-banner.ca.`
// Not "we couldn't cancel": the cancel may have worked while its answer got lost.
const PLAN_NOT_CANCELLED = `We couldn't confirm that your plan is cancelled, so nothing was deleted this time. ${TRY_AGAIN}`

/**
 * Names the banners, because the dashboard doesn't show who made which. Names alone aren't
 * enough to delete by: new banners all get the same one, so in the shared workspace someone
 * could delete the owner's. In their own workspace they only see what they made.
 */
const bannersShared = (names: string[], canSwitchToOwn: boolean) => {
  const shown = names.slice(0, 3).map((name) => `“${name || 'Untitled Banner'}”`).join(', ')
  const more = names.length > 3 ? ` and ${names.length - 3} more` : ''
  const next = canSwitchToOwn
    ? 'Check with the owner first. Then switch to your own workspace, where you only see your own banners, delete them there and try again.'
    : 'Check with the owner first, then email support@cookie-banner.ca.'
  return `You have banners in a workspace someone else owns: ${shown}${more}. Deleting your account takes them off every website that uses them. ${next}`
}

const nothingDeleted = (error: { message: string }): DeleteAccountResult => {
  console.error('[DELETE ACCOUNT] Stopped, nothing deleted:', error.message)
  return { error: NOTHING_DELETED, status: 500 }
}

/**
 * Deletes one person's account. Every step has to work before the next one starts:
 *
 * 1. Look up everything the later steps need, while nothing has changed yet.
 * 2. Stop if someone else would lose something: other people in a workspace this
 *    person owns (the database deletes a workspace with its owner), or this person's
 *    banners in a workspace someone else owns.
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
    getStripe: GetStripe
    clearBannerCache: (bannerId: string) => Promise<void>
  },
): Promise<DeleteAccountResult> {
  const [person, ownedTeams, memberships, banners] = await Promise.all([
    // No row means the account is already gone, from another tab or a try whose answer
    // got lost. The steps below then find nothing left and say it's deleted.
    supabase
      .from('User')
      .select('stripeSubscriptionId, planTier, billingCycle')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('Team').select('id').eq('owner_id', userId),
    supabase.from('TeamMember').select('team_id').eq('user_id', userId),
    supabase.from('SimpleBanners').select('id, name').eq('userId', userId),
  ])
  if (person.error) return nothingDeleted(person.error)
  if (ownedTeams.error) return nothingDeleted(ownedTeams.error)
  if (memberships.error) return nothingDeleted(memberships.error)
  if (banners.error) return nothingDeleted(banners.error)

  const ownedTeamIds = ownedTeams.data.map((team) => team.id)
  if (ownedTeamIds.length > 0) {
    const teammates = await supabase
      .from('TeamMember')
      .select('user_id')
      .in('team_id', ownedTeamIds)
      .neq('user_id', userId)
      .limit(1)
    if (teammates.error) return nothingDeleted(teammates.error)
    if (teammates.data.length > 0) return { error: TEAMMATES_LEFT, status: 409 }
  }

  // Banners belong to whoever made them, and a workspace shows those of everyone in it.
  const inSomeoneElsesTeam = memberships.data.some(({ team_id }) => !ownedTeamIds.includes(team_id))
  if (inSomeoneElsesTeam && banners.data.length > 0) {
    // The workspace menu lists memberships, so owning a workspace isn't enough to switch to it.
    const canSwitchToOwn = memberships.data.some(({ team_id }) => ownedTeamIds.includes(team_id))
    const names = banners.data.map((banner) => banner.name)
    return { error: bannersShared(names, canSwitchToOwn), status: 409 }
  }

  // Lifetime plans and plans we set up by hand have no subscription, so nothing to cancel.
  const subscriptionId: string | null | undefined = person.data?.stripeSubscriptionId
  const yearly = YEARLY_PLANS.includes(person.data?.planTier) || person.data?.billingCycle === 'annual'
  if (yearly && !subscriptionId) {
    // A yearly payment means it wasn't set up by hand: Stripe has a plan we don't know the id of.
    const payments = await supabase
      .from('Payment')
      .select('id')
      .eq('userId', userId)
      .in('planTier', YEARLY_PLANS)
      .limit(1)
    if (payments.error) return nothingDeleted(payments.error)
    if (payments.data.length > 0) return { error: planNotFound(billedBy(person.data ?? {})), status: 409 }
  }

  // Deleting the account blanks "invited by" on the people they invited to someone else's
  // workspace. A database trigger runs on that and can fail, so do it here, while stopping
  // still costs nothing. Their own row is left out: it's deleted just before the account.
  const invited = await supabase
    .from('TeamMember')
    .update({ invited_by: null })
    .eq('invited_by', userId)
    .neq('user_id', userId)
  if (invited.error) return nothingDeleted(invited.error)

  if (subscriptionId && !(await endPlan(getStripe, subscriptionId))) {
    return { error: PLAN_NOT_CANCELLED, status: 502 }
  }

  const { failed } = await deleteAccountOwnedRows(supabase, userId)
  // Also when that stopped halfway: the banners go first, so they may be gone already.
  await Promise.all(banners.data.map((banner) => clearBannerCache(banner.id)))
  if (!failed) return {}

  const message = ["We couldn't finish deleting your account."]
  if (subscriptionId) message.push('Your plan is cancelled.')
  if (failed !== 'banners' && banners.data.length > 0) message.push('Your banners are deleted.')
  if (failed === 'account' && memberships.data.length > 0) {
    message.push("You're no longer in any workspace.")
  }
  return { error: [...message, TRY_AGAIN].join(' '), status: 500 }
}

/** Cancels a plan. True when it has ended, so also when it already had. */
async function endPlan(getStripe: GetStripe, subscriptionId: string): Promise<boolean> {
  try {
    const { subscriptions } = getStripe()
    try {
      await subscriptions.cancel(subscriptionId)
    } catch (cancelError) {
      // Stripe refuses to cancel a plan twice, and a cancel can work while its answer gets
      // lost. Only look it up now: two slow calls already take over 20 seconds, and the route
      // has a time limit.
      const { status } = await subscriptions.retrieve(subscriptionId)
      if (!ENDED.includes(status)) throw cancelError
    }
    return true
  } catch (error) {
    console.error(
      '[DELETE ACCOUNT] Plan not confirmed as cancelled, nothing deleted:',
      error instanceof Error ? error.message : error,
    )
    return false
  }
}
