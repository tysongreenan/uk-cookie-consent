-- For the hourly job (app/api/cron/plan-usage): every account with banner views in a
-- month, how many, and what the job needs to know about its plan. Not run on live yet.
--
-- A banner's views belong to the owner of the workspace its maker is working in, as in
-- banner.js. The number is the raw count: bot floods are taken out later, per account.
-- The job reads a month of every account at once, each hour; the older index starts with the user.
CREATE INDEX IF NOT EXISTS idx_banner_stats_date ON banner_stats(date);

CREATE OR REPLACE FUNCTION accounts_with_views(p_month date)
RETURNS TABLE (
  account_id TEXT, views bigint, plan_tier TEXT, email TEXT, name TEXT,
  created_at timestamp, upgraded_at timestamp, subscription_ends_at timestamp,
  has_subscription boolean, owns_lifetime boolean, limits_apply_from date, last_settled timestamptz
) AS $$
  WITH counted AS (
    SELECT s.user_id, s.impressions::bigint AS n FROM banner_stats s
    WHERE s.date >= p_month AND s.date < (p_month + interval '1 month')::date
    UNION ALL
    SELECT f.user_id, f.views FROM free_view_counts f WHERE f.month = p_month
  ), per_account AS (
    SELECT COALESCE(t.owner_id, maker.id) AS id, sum(c.n)::bigint AS n
    FROM counted c
    JOIN "User" maker ON maker.id = c.user_id
    LEFT JOIN "Team" t ON t.id = maker."currentTeamId"
    GROUP BY 1
  )
  SELECT u.id, p.n, u."planTier", u.email, u.name,
    u."createdAt"::timestamp, u."upgradedAt"::timestamp, u."subscriptionEndsAt"::timestamp,
    u."stripeSubscriptionId" IS NOT NULL,
    u."stripePaymentIntentId" IS NOT NULL OR COALESCE(u."loyaltyUpgradeEligible", false),
    a.limits_apply_from, m.updated_at
  FROM per_account p
  JOIN "User" u ON u.id = p.id
  LEFT JOIN view_accounts a ON a.account_id = u.id
  LEFT JOIN view_usage_months m ON m.account_id = u.id AND m.month = p_month
  WHERE p.n > 0
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION accounts_with_views(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION accounts_with_views(date) TO service_role;
