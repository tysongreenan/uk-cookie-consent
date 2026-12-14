-- Weighted banner stats RPCs.
-- High-traffic banners report only 1 view in N (sampled). Each reported event
-- carries a weight (1 or N) and the database adds that weight instead of 1,
-- so totals stay correct. Decision time is multiplied by the weight too, so
-- averages (total_decision_time_ms / decision_count) are unchanged.
--
-- These are NEW functions (record_banner_stat / record_banner_visitor) so the
-- existing increment_banner_stat / increment_banner_visitor stay untouched for
-- already-deployed code.
--
-- Idempotent: CREATE OR REPLACE FUNCTION. Never use an empty search_path on
-- Supabase; REVOKE FROM PUBLIC alone is not enough, so anon/authenticated are
-- revoked explicitly.

CREATE OR REPLACE FUNCTION record_banner_stat(
  p_user_id TEXT,
  p_date date,
  p_event_type text,
  p_decision_time_ms bigint DEFAULT NULL,
  p_is_returning boolean DEFAULT false,
  p_banner_id TEXT DEFAULT NULL,
  p_gpc boolean DEFAULT false,
  p_weight integer DEFAULT 1
)
RETURNS void AS $$
DECLARE
  w integer := GREATEST(COALESCE(p_weight, 1), 1);
BEGIN
  INSERT INTO banner_stats (
    id, user_id, banner_id, date,
    impressions, accepts, rejects, dismisses,
    total_decision_time_ms, decision_count,
    returning_visitor_impressions, gpc_impressions
  ) VALUES (
    gen_random_uuid()::text, p_user_id, p_banner_id, p_date,
    CASE WHEN p_event_type = 'impression' THEN w ELSE 0 END,
    CASE WHEN p_event_type = 'accept' THEN w ELSE 0 END,
    CASE WHEN p_event_type = 'reject' THEN w ELSE 0 END,
    CASE WHEN p_event_type = 'dismiss' THEN w ELSE 0 END,
    COALESCE(p_decision_time_ms, 0) * w,
    CASE WHEN p_decision_time_ms IS NOT NULL AND p_decision_time_ms > 0 THEN w ELSE 0 END,
    CASE WHEN p_event_type = 'impression' AND p_is_returning THEN w ELSE 0 END,
    CASE WHEN p_gpc AND p_event_type = 'impression' THEN w ELSE 0 END
  )
  ON CONFLICT (user_id, banner_id, date) DO UPDATE SET
    impressions = banner_stats.impressions
      + CASE WHEN p_event_type = 'impression' THEN w ELSE 0 END,
    accepts = banner_stats.accepts
      + CASE WHEN p_event_type = 'accept' THEN w ELSE 0 END,
    rejects = banner_stats.rejects
      + CASE WHEN p_event_type = 'reject' THEN w ELSE 0 END,
    dismisses = banner_stats.dismisses
      + CASE WHEN p_event_type = 'dismiss' THEN w ELSE 0 END,
    total_decision_time_ms = banner_stats.total_decision_time_ms
      + COALESCE(p_decision_time_ms, 0) * w,
    decision_count = banner_stats.decision_count
      + CASE WHEN p_decision_time_ms IS NOT NULL AND p_decision_time_ms > 0 THEN w ELSE 0 END,
    returning_visitor_impressions = banner_stats.returning_visitor_impressions
      + CASE WHEN p_event_type = 'impression' AND p_is_returning THEN w ELSE 0 END,
    gpc_impressions = banner_stats.gpc_impressions
      + CASE WHEN p_gpc AND p_event_type = 'impression' THEN w ELSE 0 END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

REVOKE EXECUTE ON FUNCTION record_banner_stat(TEXT, date, text, bigint, boolean, TEXT, boolean, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION record_banner_stat(TEXT, date, text, bigint, boolean, TEXT, boolean, integer)
  TO service_role;

CREATE OR REPLACE FUNCTION record_banner_visitor(
  p_user_id TEXT,
  p_banner_id TEXT,
  p_date date,
  p_event_type text,
  p_source text DEFAULT 'direct',
  p_device text DEFAULT 'desktop',
  p_country text DEFAULT 'unknown',
  p_page_path text DEFAULT '/',
  p_decision_time_ms integer DEFAULT NULL,
  p_gpc boolean DEFAULT false,
  p_weight integer DEFAULT 1
)
RETURNS void AS $$
DECLARE
  w integer := GREATEST(COALESCE(p_weight, 1), 1);
BEGIN
  INSERT INTO banner_visitors (
    user_id, banner_id, date, source, device, country, page_path,
    impressions, accepts, rejects, dismisses,
    total_decision_time_ms, decision_count, gpc
  ) VALUES (
    p_user_id, p_banner_id, p_date, p_source, p_device, p_country, p_page_path,
    CASE WHEN p_event_type = 'impression' THEN w ELSE 0 END,
    CASE WHEN p_event_type = 'accept' THEN w ELSE 0 END,
    CASE WHEN p_event_type = 'reject' THEN w ELSE 0 END,
    CASE WHEN p_event_type = 'dismiss' THEN w ELSE 0 END,
    COALESCE(p_decision_time_ms, 0)::bigint * w,
    CASE WHEN p_decision_time_ms IS NOT NULL THEN w ELSE 0 END,
    p_gpc
  )
  ON CONFLICT (user_id, COALESCE(banner_id, ''), date, source, device, country, page_path)
  DO UPDATE SET
    impressions = banner_visitors.impressions
      + CASE WHEN p_event_type = 'impression' THEN w ELSE 0 END,
    accepts = banner_visitors.accepts
      + CASE WHEN p_event_type = 'accept' THEN w ELSE 0 END,
    rejects = banner_visitors.rejects
      + CASE WHEN p_event_type = 'reject' THEN w ELSE 0 END,
    dismisses = banner_visitors.dismisses
      + CASE WHEN p_event_type = 'dismiss' THEN w ELSE 0 END,
    total_decision_time_ms = banner_visitors.total_decision_time_ms
      + COALESCE(p_decision_time_ms, 0)::bigint * w,
    decision_count = banner_visitors.decision_count
      + CASE WHEN p_decision_time_ms IS NOT NULL THEN w ELSE 0 END,
    gpc = p_gpc,
    updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

REVOKE EXECUTE ON FUNCTION record_banner_visitor(TEXT, TEXT, date, text, text, text, text, text, integer, boolean, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION record_banner_visitor(TEXT, TEXT, date, text, text, text, text, text, integer, boolean, integer)
  TO service_role;
