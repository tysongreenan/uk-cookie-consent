-- Monthly banner view counts for free accounts.
-- Counting only: nothing reads this to switch a banner off yet.
-- One row per banner per calendar month (UTC). No visitor data is stored.
--
-- Idempotent: IF NOT EXISTS + CREATE OR REPLACE.

CREATE TABLE IF NOT EXISTS free_view_counts (
  user_id TEXT NOT NULL,
  banner_id TEXT NOT NULL,
  month date NOT NULL,
  views bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, banner_id, month)
);

-- Service role only: RLS on with no policies.
ALTER TABLE free_view_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON free_view_counts FROM anon, authenticated;

CREATE OR REPLACE FUNCTION increment_free_view(
  p_user_id TEXT,
  p_banner_id TEXT,
  p_month date,
  p_weight integer DEFAULT 1
)
RETURNS void AS $$
BEGIN
  INSERT INTO free_view_counts (user_id, banner_id, month, views)
  VALUES (p_user_id, p_banner_id, p_month, GREATEST(p_weight, 1))
  ON CONFLICT (user_id, banner_id, month)
  DO UPDATE SET
    views = free_view_counts.views + GREATEST(p_weight, 1),
    updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- REVOKE FROM PUBLIC alone does not remove the Supabase default grants.
REVOKE EXECUTE ON FUNCTION increment_free_view(TEXT, TEXT, date, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION increment_free_view(TEXT, TEXT, date, integer) TO service_role;
