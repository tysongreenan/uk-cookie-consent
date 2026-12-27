-- For new databases only. The live database already has this table and these functions, so don't run it there.
-- The only other copy lived under scripts/archive, which is deleted. Columns match /api/banners/simple*.
-- It stops by itself if the table is already there.

BEGIN;
DO $$ BEGIN
  IF to_regclass('public."SimpleBanners"') IS NOT NULL THEN
    RAISE EXCEPTION 'SimpleBanners already exists: this file is for new databases only';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "SimpleBanners" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "isActive" BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS "SimpleBanners_userId_idx" ON "SimpleBanners"("userId");
CREATE INDEX IF NOT EXISTS "SimpleBanners_createdAt_idx" ON "SimpleBanners"("createdAt");

-- POST /api/banners/simple calls this RPC; it previously lived only in scripts/archive.
CREATE OR REPLACE FUNCTION create_banner_simple(
    banner_id TEXT,
    banner_name TEXT,
    banner_config JSONB,
    banner_code TEXT,
    user_id TEXT
)
RETURNS TEXT AS $$
BEGIN
    INSERT INTO "SimpleBanners" (
        "id",
        "name",
        "config",
        "code",
        "userId",
        "createdAt",
        "updatedAt"
    ) VALUES (
        banner_id,
        banner_name,
        banner_config,
        banner_code,
        user_id,
        NOW(),
        NOW()
    );

    RETURN banner_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

-- These also lived only under scripts/archive. Live API:
-- PATCH/DELETE /api/banners/simple/[id], GET /api/banners/simple/[id]/code
CREATE OR REPLACE FUNCTION update_banner_simple(
    banner_id TEXT,
    banner_name TEXT,
    banner_config JSONB,
    banner_code TEXT,
    user_id TEXT
)
RETURNS TEXT AS $$
BEGIN
    UPDATE "SimpleBanners"
    SET
        "name" = banner_name,
        "config" = banner_config,
        "code" = banner_code,
        "updatedAt" = NOW()
    WHERE "id" = banner_id AND "userId" = user_id;

    RETURN banner_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION delete_banner_simple(
    banner_id TEXT,
    user_id TEXT
)
RETURNS BOOLEAN AS $$
BEGIN
    DELETE FROM "SimpleBanners"
    WHERE "id" = banner_id AND "userId" = user_id;

    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION get_banner_code_simple(
    banner_id TEXT,
    user_id TEXT
)
RETURNS TABLE (
    code TEXT,
    name TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        sb."code",
        sb."name"
    FROM "SimpleBanners" sb
    WHERE sb."id" = banner_id AND sb."userId" = user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

-- Only the server calls these, with the service role. They trust the user_id they're given, so nobody else may run
-- them (same rule as 20261029000001_revoke_anon_rpc_execute.sql).
REVOKE EXECUTE ON FUNCTION
    create_banner_simple(TEXT, TEXT, JSONB, TEXT, TEXT),
    update_banner_simple(TEXT, TEXT, JSONB, TEXT, TEXT),
    delete_banner_simple(TEXT, TEXT),
    get_banner_code_simple(TEXT, TEXT)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
    create_banner_simple(TEXT, TEXT, JSONB, TEXT, TEXT),
    update_banner_simple(TEXT, TEXT, JSONB, TEXT, TEXT),
    delete_banner_simple(TEXT, TEXT),
    get_banner_code_simple(TEXT, TEXT)
TO service_role;
COMMIT;
