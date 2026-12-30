-- One call that saves the statistics of a whole request.
--
-- /api/v1/track made two calls per banner event: record_banner_stat and record_banner_visitor. This runs the same
-- two functions for a list of events, so the numbers come out the same with one trip to the database.
--
-- It is one transaction: every event is saved, or none. The server relies on that to know when it may try again.
--
-- The order matters. Two requests that lock the same rows in a different order would block each other, so visitor rows
-- always go in the order of their unique key. The banner's daily total, the row every request needs, goes last and is
-- held for the shortest time. Events with the same key keep the order they were sent in.
--
-- SECURITY INVOKER (the default) on purpose: the two functions inside check the caller's rights themselves.
CREATE OR REPLACE FUNCTION public.record_banner_events(
  p_user_id text,
  p_banner_id text,
  p_date date,
  p_events jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  e record;
BEGIN
  FOR e IN
    SELECT *
    FROM ROWS FROM (jsonb_to_recordset(p_events) AS (
      type text, source text, device text, country text, page_path text,
      decision_time_ms integer, gpc boolean, weight integer
    )) WITH ORDINALITY AS t(type, source, device, country, page_path, decision_time_ms, gpc, weight, n)
    ORDER BY t.source COLLATE "C", t.device COLLATE "C", t.country COLLATE "C", t.page_path COLLATE "C", t.n
  LOOP
    PERFORM public.record_banner_visitor(
      p_user_id => p_user_id, p_banner_id => p_banner_id, p_date => p_date, p_event_type => e.type,
      p_source => e.source, p_device => e.device, p_country => e.country, p_page_path => e.page_path,
      p_decision_time_ms => e.decision_time_ms, p_gpc => e.gpc, p_weight => e.weight
    );
  END LOOP;

  FOR e IN
    SELECT *
    FROM jsonb_to_recordset(p_events) AS t(
      type text, decision_time_ms bigint, is_returning boolean, gpc boolean, weight integer
    )
  LOOP
    PERFORM public.record_banner_stat(
      p_user_id => p_user_id, p_date => p_date, p_event_type => e.type,
      p_decision_time_ms => e.decision_time_ms, p_is_returning => e.is_returning,
      p_banner_id => p_banner_id, p_gpc => e.gpc, p_weight => e.weight
    );
  END LOOP;
END;
$$;

-- Supabase lets anon and authenticated run every new function, so revoking from PUBLIC alone does nothing.
REVOKE ALL ON FUNCTION public.record_banner_events(text, text, date, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_banner_events(text, text, date, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
