-- Usage limits and top-ups (lib/plan-settings.ts). Not run on live yet.
--
-- Views themselves stay where they are counted today: banner_stats (per banner per
-- day) and free_view_counts (per banner per month). These tables hold what follows
-- from the counts: how many top-up views are left, what a month used, who paid for
-- what, and which emails went out. No visitor data.
--
-- Nothing here does anything until the app's off switch (NEW_PRICING_FROM) is on.
-- Idempotent: IF NOT EXISTS + CREATE OR REPLACE.

-- One row per account. account_id is "User".id of whoever holds the plan.
CREATE TABLE IF NOT EXISTS view_accounts (
  account_id TEXT PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE,
  topup_balance bigint NOT NULL DEFAULT 0 CHECK (topup_balance >= 0),
  -- Accounts from before the new pricing: the day a limit starts to apply, set once
  -- their notice has been sent. NULL means no notice yet, so no limit.
  limits_apply_from date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One row per account per calendar month (UTC).
CREATE TABLE IF NOT EXISTS view_usage_months (
  account_id TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  month date NOT NULL,
  views bigint NOT NULL DEFAULT 0,          -- counted views, bot floods already left out
  allowance bigint NOT NULL DEFAULT 0,      -- the best plan the account had this month
  topup_used bigint NOT NULL DEFAULT 0,
  waived bigint NOT NULL DEFAULT 0,         -- views over the limit we don't charge a top-up for
  ran_out_at timestamptz,                   -- included views and top-ups are both used up
  stops_at timestamptz,                     -- set only after the "used up" email was sent
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, month)
);

-- One row per paid top-up. The unique checkout id is what makes a repeated webhook harmless.
CREATE TABLE IF NOT EXISTS view_topups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  stripe_session_id TEXT NOT NULL UNIQUE,
  stripe_payment_intent_id TEXT UNIQUE,
  views bigint NOT NULL CHECK (views > 0),
  amount_cents integer NOT NULL,
  currency TEXT NOT NULL,
  views_taken_back bigint NOT NULL DEFAULT 0, -- by a refund or a chargeback
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_view_topups_account ON view_topups (account_id, created_at DESC);

-- One row per email, so two runs of the hourly job can't both send it.
CREATE TABLE IF NOT EXISTS plan_notices (
  account_id TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  period TEXT NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  PRIMARY KEY (account_id, kind, period)
);

-- Service role only: RLS on with no policies.
ALTER TABLE view_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE view_usage_months ENABLE ROW LEVEL SECURITY;
ALTER TABLE view_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON view_accounts, view_usage_months, view_topups, plan_notices FROM anon, authenticated;
GRANT ALL ON view_accounts, view_usage_months, view_topups, plan_notices TO service_role;

-- Works out one month for one account from its total view count. Every value is set
-- from the total, never added to, so running it twice, or twice at once, gives the
-- same answer, and a corrected count gives top-up views back.
CREATE OR REPLACE FUNCTION settle_view_usage(
  p_account_id TEXT,
  p_month date,
  p_views bigint,
  p_allowance bigint,
  -- false while no limit applies to the account: views are noted, nothing is used up.
  p_enforce boolean
)
RETURNS view_usage_months AS $$
DECLARE
  acct view_accounts;
  m view_usage_months;
  over bigint := 0;
  used bigint;
BEGIN
  -- The account row is the lock: always taken first, here and in the functions below.
  INSERT INTO view_accounts (account_id) VALUES (p_account_id) ON CONFLICT DO NOTHING;
  SELECT * INTO acct FROM view_accounts WHERE account_id = p_account_id FOR UPDATE;
  INSERT INTO view_usage_months (account_id, month) VALUES (p_account_id, p_month) ON CONFLICT DO NOTHING;
  SELECT * INTO m FROM view_usage_months WHERE account_id = p_account_id AND month = p_month;

  m.views := GREATEST(p_views, 0);
  -- Someone who moves to a smaller plan keeps this month's larger one until it ends.
  m.allowance := GREATEST(m.allowance, p_allowance);
  IF p_enforce THEN
    over := GREATEST(m.views - m.allowance - m.waived, 0);
  END IF;
  used := LEAST(over, m.topup_used + acct.topup_balance);

  UPDATE view_accounts
  SET topup_balance = topup_balance + m.topup_used - used, updated_at = now()
  WHERE account_id = p_account_id;

  UPDATE view_usage_months SET
    views = m.views,
    allowance = m.allowance,
    topup_used = used,
    ran_out_at = CASE WHEN over > used THEN COALESCE(m.ran_out_at, now()) END,
    stops_at = CASE WHEN over > used THEN m.stops_at END,
    updated_at = now()
  WHERE account_id = p_account_id AND month = p_month
  RETURNING * INTO m;
  RETURN m;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Adds a paid top-up once. Returns false when this checkout was already credited.
-- Views that went over before the payment are waived: a top-up buys new views, and a
-- stopped banner always comes back.
CREATE OR REPLACE FUNCTION credit_view_topup(
  p_account_id TEXT,
  p_month date,
  p_session_id TEXT,
  p_payment_intent_id TEXT,
  p_views bigint,
  p_amount_cents integer,
  p_currency TEXT
)
RETURNS boolean AS $$
BEGIN
  INSERT INTO view_accounts (account_id) VALUES (p_account_id) ON CONFLICT DO NOTHING;
  PERFORM 1 FROM view_accounts WHERE account_id = p_account_id FOR UPDATE;

  INSERT INTO view_topups (account_id, stripe_session_id, stripe_payment_intent_id, views, amount_cents, currency)
  VALUES (p_account_id, p_session_id, p_payment_intent_id, p_views, p_amount_cents, p_currency)
  ON CONFLICT (stripe_session_id) DO NOTHING;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE view_accounts SET topup_balance = topup_balance + p_views, updated_at = now()
  WHERE account_id = p_account_id;

  UPDATE view_usage_months SET
    waived = GREATEST(views - allowance - topup_used, waived),
    ran_out_at = NULL, stops_at = NULL, updated_at = now()
  WHERE account_id = p_account_id AND month = p_month AND ran_out_at IS NOT NULL;
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Takes a refunded or disputed top-up back: the refunded share of its views, as far as
-- they are still unused. Works from the total refunded so far, so a repeat does nothing.
-- Refunds are made by hand by us, so a waived overage is not put back.
-- Returns the account, or NULL when the payment is not a top-up.
CREATE OR REPLACE FUNCTION take_back_view_topup(
  p_payment_intent_id TEXT,
  p_refunded_cents bigint,
  p_charged_cents bigint
)
RETURNS TEXT AS $$
DECLARE
  t view_topups;
  target bigint;
  short bigint;
BEGIN
  SELECT * INTO t FROM view_topups WHERE stripe_payment_intent_id = p_payment_intent_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  PERFORM 1 FROM view_accounts WHERE account_id = t.account_id FOR UPDATE;
  -- Read again now that nobody else can change it.
  SELECT * INTO t FROM view_topups WHERE id = t.id;

  target := LEAST(t.views, t.views * p_refunded_cents / GREATEST(p_charged_cents, 1));
  IF target > t.views_taken_back THEN
    -- What was already used can't be taken back. Write it off, so that a later
    -- correction or a bigger plan doesn't hand the refunded views out again.
    SELECT GREATEST(target - t.views_taken_back - topup_balance, 0) INTO short
    FROM view_accounts WHERE account_id = t.account_id;
    UPDATE view_usage_months
    SET waived = waived + LEAST(short, topup_used), topup_used = topup_used - LEAST(short, topup_used)
    WHERE account_id = t.account_id
      AND month = (SELECT max(month) FROM view_usage_months WHERE account_id = t.account_id);
    UPDATE view_accounts
    SET topup_balance = GREATEST(topup_balance - (target - t.views_taken_back), 0), updated_at = now()
    WHERE account_id = t.account_id;
    UPDATE view_topups SET views_taken_back = target WHERE id = t.id;
  END IF;
  RETURN t.account_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- True for the one caller that may send this email. A claim that never got marked as
-- sent (the server died) can be taken again after an hour.
CREATE OR REPLACE FUNCTION claim_plan_notice(p_account_id TEXT, p_kind TEXT, p_period TEXT)
RETURNS boolean AS $$
BEGIN
  INSERT INTO plan_notices (account_id, kind, period) VALUES (p_account_id, p_kind, p_period)
  ON CONFLICT (account_id, kind, period) DO UPDATE SET claimed_at = now()
    WHERE plan_notices.sent_at IS NULL AND plan_notices.claimed_at < now() - interval '1 hour';
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- REVOKE FROM PUBLIC alone does not remove the Supabase default grants.
REVOKE EXECUTE ON FUNCTION settle_view_usage(TEXT, date, bigint, bigint, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION credit_view_topup(TEXT, date, TEXT, TEXT, bigint, integer, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION take_back_view_topup(TEXT, bigint, bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION claim_plan_notice(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION settle_view_usage(TEXT, date, bigint, bigint, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION credit_view_topup(TEXT, date, TEXT, TEXT, bigint, integer, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION take_back_view_topup(TEXT, bigint, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION claim_plan_notice(TEXT, TEXT, TEXT) TO service_role;
