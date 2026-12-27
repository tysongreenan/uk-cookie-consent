-- Let the monthly job make next months' consent_records tables again.
--
-- /api/cron/consent-partitions calls create_consent_records_partition(), which was not allowed to create a
-- table, so every run failed. The tables up to February 2027 were made by hand. Without a March table,
-- consent records stop saving on 2027-03-01.
--
-- What changes:
--   SECURITY DEFINER  it runs as its owner, who may create tables. Only the job can call it.
--   timezone          a month starts at midnight UTC, like the older months, whatever the session is set to.
--   lock_timeout      adding a month locks consent_records for a moment, and new consent records wait behind
--                     that lock. If it isn't free within 3 seconds, give up. The job works 3 months ahead, so
--                     the next run can try again.
--   the check         a month is done once its table is part of consent_records. Any table with that name used
--                     to count, so the job could report success while the month's records were refused.
--   REVOKE TRUNCATE   the same rights as the older months.
--
-- Careful: a later CREATE OR REPLACE without SECURITY DEFINER quietly breaks the job again.
CREATE OR REPLACE FUNCTION public.create_consent_records_partition(target_month date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
SET timezone = 'UTC'
SET lock_timeout = '3s'
AS $$
DECLARE
  partition_name text;
  start_date date;
  end_date date;
BEGIN
  start_date := date_trunc('month', target_month)::date;
  end_date := (start_date + interval '1 month')::date;
  partition_name := 'consent_records_' || to_char(start_date, 'YYYY_MM');

  -- If another table already has the name, CREATE TABLE fails and the job reports it
  IF NOT EXISTS (
    SELECT 1 FROM pg_inherits JOIN pg_class ON pg_class.oid = inhrelid
    WHERE inhparent = 'public.consent_records'::regclass AND relname = partition_name
  ) THEN
    EXECUTE format(
      'CREATE TABLE %I PARTITION OF consent_records FOR VALUES FROM (%L) TO (%L)',
      partition_name, start_date, end_date
    );
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', partition_name);
    EXECUTE format('REVOKE TRUNCATE ON TABLE %I FROM anon, authenticated', partition_name);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.create_consent_records_partition(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_consent_records_partition(date) TO service_role;
