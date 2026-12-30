-- Usage limits and top-ups (lib/plan-settings.ts). Not run on live yet.
--
-- Views themselves stay where they are counted today: banner_stats (per banner per
-- day) and free_view_counts (per banner per month). These tables hold what follows
-- from the counts: how many top-up views are left, what a period used, who paid for
-- what, and which emails went out. No visitor data.
--
-- A period is a calendar month on Free and the customer's own billing year on a paid
-- plan. lib/usage-math.ts (periodFor) works out which one a day falls in.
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
  -- The day an account from before the new pricing picked Starter, which always has a
  -- limit. Only used while on Starter, so trying it out costs nobody a bigger plan without one.
  starter_from date,
  -- The day Stripe's billing year started, first or last time. Every later year follows
  -- from it, so a renewal needs no message from Stripe to start a new total.
  year_anchor date,
  -- The day a paid plan ended and the account went to Free. That month counts from here.
  free_from date,
  -- When they turned the monthly report off. NULL means on. Stays when the plan changes.
  monthly_report_off_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One row per account per period (UTC days).
CREATE TABLE IF NOT EXISTS view_periods (
  account_id TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('month', 'year')),
  starts_on date NOT NULL,
  ends_on date NOT NULL,                    -- the first day after it
  views bigint NOT NULL DEFAULT 0,          -- counted views, bot floods already left out
  plan_views bigint NOT NULL DEFAULT 0,     -- what the plan they are on gives for a whole period
  allowance bigint NOT NULL DEFAULT 0,      -- what this period really has: differs after a move partway
  topup_used bigint NOT NULL DEFAULT 0,
  waived bigint NOT NULL DEFAULT 0,         -- views over the limit we don't charge a top-up for
  waived_by_move bigint NOT NULL DEFAULT 0, -- the part of waived that came from moving down; moving up again takes it back
  ran_out_at timestamptz,                   -- included views and top-ups are both used up
  stops_at timestamptz,                     -- set only after the "used up" email was sent
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, kind, starts_on),
  CHECK (ends_on > starts_on)
);

-- Counted views per account per finished day, all banners together. Written once per day
-- and never changed, so a billing year is at most 366 small rows to add up, however many
-- banners an account has, and old days don't change when someone leaves a workspace.
CREATE TABLE IF NOT EXISTS view_days (
  account_id TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  day date NOT NULL,
  views bigint NOT NULL,
  PRIMARY KEY (account_id, day)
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
ALTER TABLE view_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE view_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE view_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON view_accounts, view_periods, view_days, view_topups, plan_notices FROM anon, authenticated;
GRANT ALL ON view_accounts, view_periods, view_days, view_topups, plan_notices TO service_role;

-- Works out one period for one account from its total view count. Every value is set
-- from the total, never added to, so running it twice, or twice at once, gives the
-- same answer, and a corrected count gives top-up views back.
CREATE OR REPLACE FUNCTION settle_view_usage(
  p_account_id TEXT,
  p_kind TEXT,
  p_starts_on date,
  p_ends_on date,
  p_views bigint,
  -- What the plan gives for a whole period. Only used when the period has no row yet:
  -- after that, only move_view_plan and start_view_year change what a period has. The
  -- caller may have read the plan just before it changed.
  p_plan_views bigint,
  -- false while no limit applies to the account: views are noted, nothing is used up.
  p_enforce boolean
)
RETURNS view_periods AS $$
DECLARE
  acct view_accounts;
  m view_periods;
  over bigint := 0;
  used bigint;
BEGIN
  -- The account row is the lock: always taken first, here and in the functions below.
  INSERT INTO view_accounts (account_id) VALUES (p_account_id) ON CONFLICT DO NOTHING;
  SELECT * INTO acct FROM view_accounts WHERE account_id = p_account_id FOR UPDATE;
  INSERT INTO view_periods (account_id, kind, starts_on, ends_on, plan_views, allowance)
  VALUES (p_account_id, p_kind, p_starts_on, p_ends_on, p_plan_views, p_plan_views) ON CONFLICT DO NOTHING;
  SELECT * INTO m FROM view_periods WHERE account_id = p_account_id AND kind = p_kind AND starts_on = p_starts_on;

  m.views := GREATEST(p_views, 0);
  IF p_enforce THEN
    over := GREATEST(m.views - m.allowance - m.waived, 0);
  END IF;
  -- A period that has ended never takes more from the balance: that may have been bought since.
  used := LEAST(over, m.topup_used + CASE WHEN m.ends_on > (now() AT TIME ZONE 'utc')::date THEN acct.topup_balance ELSE 0 END);

  UPDATE view_accounts
  SET topup_balance = topup_balance + m.topup_used - used, updated_at = now()
  WHERE account_id = p_account_id;

  UPDATE view_periods SET
    views = m.views,
    topup_used = used,
    ran_out_at = CASE WHEN over > used THEN COALESCE(m.ran_out_at, now()) END,
    stops_at = CASE WHEN over > used THEN m.stops_at END,
    updated_at = now()
  WHERE account_id = p_account_id AND kind = p_kind AND starts_on = p_starts_on
  RETURNING * INTO m;
  RETURN m;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- A yearly plan was bought: its first year starts, with the full total. Sets everything,
-- so a repeat changes nothing. A free banner that had stopped, or was about to, is on again.
CREATE OR REPLACE FUNCTION start_view_year(p_account_id TEXT, p_starts_on date, p_ends_on date, p_plan_views bigint)
RETURNS void AS $$
BEGIN
  INSERT INTO view_accounts (account_id) VALUES (p_account_id) ON CONFLICT DO NOTHING;
  PERFORM 1 FROM view_accounts WHERE account_id = p_account_id FOR UPDATE;
  UPDATE view_accounts SET year_anchor = p_starts_on, updated_at = now() WHERE account_id = p_account_id;
  UPDATE view_periods SET stops_at = NULL WHERE account_id = p_account_id AND stops_at IS NOT NULL;
  INSERT INTO view_periods (account_id, kind, starts_on, ends_on, plan_views, allowance)
  VALUES (p_account_id, 'year', p_starts_on, p_ends_on, p_plan_views, p_plan_views)
  ON CONFLICT (account_id, kind, starts_on) DO UPDATE SET
    ends_on = EXCLUDED.ends_on, plan_views = EXCLUDED.plan_views, allowance = EXCLUDED.allowance, updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- The plan changed partway through a billing year. The year gains (or loses) the
-- difference between the two plans for the days that are left, today included, which is
-- how Stripe works out the money. Returns that difference.
-- A repeat does nothing: the row remembers which plan it was last worked out for.
-- Moving up, like a top-up, buys new views: what went over before it is waived. Moving
-- down never charges views from before it to the added ones: those were in the plan then.
-- Moving up again takes that back, or going down and up would add views for nothing.
-- Must stay the same sum as moveUp in lib/usage-math.ts, which shows it before they pay.
CREATE OR REPLACE FUNCTION move_view_plan(
  p_account_id TEXT, p_starts_on date, p_ends_on date, p_day date, p_from_views bigint, p_to_views bigint
)
RETURNS bigint AS $$
DECLARE
  m view_periods;
  added bigint;
  total bigint;
  let_go bigint;
  back bigint := 0;
BEGIN
  INSERT INTO view_accounts (account_id) VALUES (p_account_id) ON CONFLICT DO NOTHING;
  PERFORM 1 FROM view_accounts WHERE account_id = p_account_id FOR UPDATE;
  INSERT INTO view_periods (account_id, kind, starts_on, ends_on, plan_views, allowance)
  VALUES (p_account_id, 'year', p_starts_on, p_ends_on, p_from_views, p_from_views) ON CONFLICT DO NOTHING;
  SELECT * INTO m FROM view_periods WHERE account_id = p_account_id AND kind = 'year' AND starts_on = p_starts_on;
  IF m.plan_views = p_to_views THEN
    RETURN 0;
  END IF;
  added := round((p_to_views - m.plan_views)::numeric * LEAST(GREATEST(m.ends_on - p_day, 0), m.ends_on - m.starts_on) / (m.ends_on - m.starts_on));
  total := GREATEST(m.allowance + added, 0);
  let_go := CASE
      WHEN added > 0 AND m.ran_out_at IS NOT NULL THEN GREATEST(m.views - m.allowance - m.topup_used, m.waived)
      WHEN added < 0 THEN GREATEST(LEAST(m.views, m.allowance + m.waived) - total, m.waived)
      ELSE m.waived END;
  IF added > 0 THEN
    back := LEAST(m.waived_by_move, added, let_go);
  END IF;
  UPDATE view_periods SET
    plan_views = p_to_views,
    allowance = total,
    waived = let_go - back,
    waived_by_move = CASE WHEN added < 0 THEN m.waived_by_move + let_go - m.waived ELSE m.waived_by_move - back END,
    ran_out_at = CASE WHEN added > 0 THEN NULL ELSE m.ran_out_at END,
    stops_at = CASE WHEN added > 0 THEN NULL ELSE m.stops_at END,
    updated_at = now()
  WHERE account_id = p_account_id AND kind = 'year' AND starts_on = p_starts_on;
  RETURN added;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Remembers the day Stripe's billing year starts. When that turns out a few days off from
-- what was used so far, the year moves along instead of counting the same views twice.
CREATE OR REPLACE FUNCTION note_view_year(p_account_id TEXT, p_anchor date, p_starts_on date, p_ends_on date)
RETURNS void AS $$
BEGIN
  INSERT INTO view_accounts (account_id) VALUES (p_account_id) ON CONFLICT DO NOTHING;
  PERFORM 1 FROM view_accounts WHERE account_id = p_account_id FOR UPDATE;
  UPDATE view_accounts SET year_anchor = p_anchor, updated_at = now() WHERE account_id = p_account_id;
  UPDATE view_periods SET starts_on = p_starts_on, ends_on = p_ends_on
  WHERE account_id = p_account_id AND kind = 'year' AND abs(starts_on - p_starts_on) BETWEEN 1 AND 31
    AND NOT EXISTS (SELECT 1 FROM view_periods o WHERE o.account_id = p_account_id AND o.kind = 'year' AND o.starts_on = p_starts_on)
    AND starts_on = (SELECT max(o.starts_on) FROM view_periods o WHERE o.account_id = p_account_id AND o.kind = 'year');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- A paid plan ended: Free counts from this day. Never moves a day back, so an old message
-- from Stripe can't bring back views that were already counted.
CREATE OR REPLACE FUNCTION start_view_free(p_account_id TEXT, p_day date)
RETURNS void AS $$
BEGIN
  INSERT INTO view_accounts (account_id) VALUES (p_account_id) ON CONFLICT DO NOTHING;
  UPDATE view_accounts SET free_from = GREATEST(free_from, p_day), updated_at = now() WHERE account_id = p_account_id;
  UPDATE view_periods SET stops_at = NULL WHERE account_id = p_account_id AND stops_at IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Adds a paid top-up once. Returns false when this checkout was already credited.
-- Views that went over before the payment are waived: a top-up buys new views, and a
-- stopped banner always comes back.
CREATE OR REPLACE FUNCTION credit_view_topup(
  p_account_id TEXT,
  p_kind TEXT,
  p_starts_on date,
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

  UPDATE view_periods SET
    waived = GREATEST(views - allowance - topup_used, waived),
    ran_out_at = NULL, stops_at = NULL, updated_at = now()
  WHERE account_id = p_account_id AND kind = p_kind AND starts_on = p_starts_on AND ran_out_at IS NOT NULL;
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
    UPDATE view_periods
    SET waived = waived + LEAST(short, topup_used), topup_used = topup_used - LEAST(short, topup_used)
    WHERE account_id = t.account_id
      AND (kind, starts_on) = (SELECT kind, starts_on FROM view_periods WHERE account_id = t.account_id ORDER BY starts_on DESC, updated_at DESC LIMIT 1);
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
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'settle_view_usage(TEXT, TEXT, date, date, bigint, bigint, boolean)',
    'start_view_year(TEXT, date, date, bigint)',
    'move_view_plan(TEXT, date, date, date, bigint, bigint)',
    'note_view_year(TEXT, date, date, date)',
    'start_view_free(TEXT, date)',
    'credit_view_topup(TEXT, TEXT, date, TEXT, TEXT, bigint, integer, TEXT)',
    'take_back_view_topup(TEXT, bigint, bigint)',
    'claim_plan_notice(TEXT, TEXT, TEXT)'
  ] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END;
$$;
