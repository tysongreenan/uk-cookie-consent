-- One call that saves the statistics of a whole request.
--
-- /api/v1/track made two calls per banner event: record_banner_stat and record_banner_visitor. This runs the same
-- two functions for a list of events, so the numbers come out the same with one trip to the database.
--
-- It is one transaction: every event is saved, or none. The server relies on that to know when it may try again.
--
-- The order of the locks matters, because this holds them all until the end:
-- 1. The account, with the light lock a new row takes on it anyway. Deleting an account locks it first and then
--    removes these rows. Without this line that deletion and a request can block each other, and the deletion fails.
-- 2. The banner's daily total (record_banner_stat goes first). Two requests for the same banner wait for each other
--    there, before they hold any visitor row.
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
  PERFORM 1 FROM public."User" WHERE id = p_user_id FOR KEY SHARE;

  FOR e IN
    SELECT *
    FROM jsonb_to_recordset(p_events) AS t(
      type text, source text, device text, country text, page_path text,
      decision_time_ms integer, is_returning boolean, gpc boolean, weight integer
    )
  LOOP
    PERFORM public.record_banner_stat(
      p_user_id => p_user_id, p_date => p_date, p_event_type => e.type,
      p_decision_time_ms => e.decision_time_ms, p_is_returning => e.is_returning,
      p_banner_id => p_banner_id, p_gpc => e.gpc, p_weight => e.weight
    );
    PERFORM public.record_banner_visitor(
      p_user_id => p_user_id, p_banner_id => p_banner_id, p_date => p_date, p_event_type => e.type,
      p_source => e.source, p_device => e.device, p_country => e.country, p_page_path => e.page_path,
      p_decision_time_ms => e.decision_time_ms, p_gpc => e.gpc, p_weight => e.weight
    );
  END LOOP;
END;
$$;

-- Supabase lets anon and authenticated run every new function, so revoking from PUBLIC alone does nothing.
REVOKE ALL ON FUNCTION public.record_banner_events(text, text, date, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_banner_events(text, text, date, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
