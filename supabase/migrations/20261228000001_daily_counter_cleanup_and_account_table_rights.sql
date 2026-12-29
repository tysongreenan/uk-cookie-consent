-- 1. The daily clean-up of the rate limit counters.
--
-- /api/cron/cleanup-rate-limits calls this function once a day. The counters hold IP addresses, and a counter is
-- never read again once its limit has run out. 24 hours is the longest limit in the app (dailyChatRateLimit).
--
-- No RETURNING ... INTO here: that stops with "query returned more than one row" as soon as two counters are old.
CREATE OR REPLACE FUNCTION public.cleanup_rate_limit_buckets()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.rate_limit_buckets
  WHERE window_start < now() - interval '24 hours';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_rate_limit_buckets() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_rate_limit_buckets() TO service_role;

-- 2. Only the server writes to this table. Live has been set up this way since 2026-12-28; this keeps the
--    migrations in step with it.
REVOKE INSERT, UPDATE ON TABLE public."User" FROM authenticated;
DROP POLICY IF EXISTS "Users can insert their own data" ON public."User";
DROP POLICY IF EXISTS "Users can update own record" ON public."User";
