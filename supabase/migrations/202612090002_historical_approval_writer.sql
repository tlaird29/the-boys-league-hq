
BEGIN;

DO $$
BEGIN

  IF NOT EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname =
      'boys_historical_approval_writer'
  ) THEN

    CREATE ROLE boys_historical_approval_writer
      NOLOGIN
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOREPLICATION
      NOBYPASSRLS;

  END IF;

END;
$$;

GRANT USAGE ON SCHEMA public
TO boys_historical_approval_writer;

REVOKE ALL ON TABLE
  public.historical_award_approvals,
  public.historical_refresh_executions
FROM boys_historical_approval_writer;

CREATE OR REPLACE FUNCTION
  public.record_historical_award_approval(
    p_season integer,
    p_revision bigint,
    p_fingerprint text,
    p_commissioner_id text
  )
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE

  v_existing
    public.historical_award_approvals%ROWTYPE;

BEGIN

  IF p_season IS NULL
    OR p_season NOT BETWEEN 2020 AND 2100
    OR p_revision IS NULL
    OR p_revision <= 0
    OR p_fingerprint IS NULL
    OR p_fingerprint !~ '^[a-f0-9]{64}$'
    OR p_commissioner_id IS NULL
    OR length(trim(p_commissioner_id)) = 0
  THEN

    RAISE EXCEPTION
      'Invalid historical award approval';

  END IF;

  INSERT INTO public.historical_award_approvals (

    season,

    revision,

    fingerprint,

    approved_by,

    approved_at,

    status

  )
  VALUES (

    p_season,

    p_revision,

    p_fingerprint,

    trim(p_commissioner_id),

    now(),

    'approved'

  )

  ON CONFLICT (season, revision)
  DO NOTHING;

  SELECT *
  INTO v_existing
  FROM public.historical_award_approvals
  WHERE season = p_season
    AND revision = p_revision;

  IF v_existing.status
      IS DISTINCT FROM 'approved'
    OR v_existing.fingerprint
      IS DISTINCT FROM p_fingerprint
    OR v_existing.approved_by
      IS DISTINCT FROM trim(p_commissioner_id)
  THEN

    RAISE EXCEPTION
      'Existing approval evidence conflicts';

  END IF;

  RETURN true;

END;
$$;

CREATE OR REPLACE FUNCTION
  public.revoke_historical_award_approval(
    p_season integer,
    p_revision bigint,
    p_commissioner_id text
  )
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE

  v_updated integer;

BEGIN

  UPDATE public.historical_award_approvals

  SET

    status = 'revoked',

    revoked_at = now()

  WHERE season = p_season
    AND revision = p_revision
    AND approved_by = trim(p_commissioner_id)
    AND status = 'approved';

  GET DIAGNOSTICS
    v_updated = ROW_COUNT;

  RETURN v_updated = 1;

END;
$$;

REVOKE ALL ON FUNCTION
  public.record_historical_award_approval(
    integer, bigint, text, text
  ),
  public.revoke_historical_award_approval(
    integer, bigint, text
  )
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_publisher;

GRANT EXECUTE ON FUNCTION
  public.record_historical_award_approval(
    integer, bigint, text, text
  ),
  public.revoke_historical_award_approval(
    integer, bigint, text
  )
TO boys_historical_approval_writer;

REVOKE ALL ON FUNCTION
  public.claim_historical_refresh(
    text, uuid
  ),
  public.finish_historical_refresh(
    text, uuid, text, bigint
  ),
  public.publish_verified_manager_trophy_archive(
    bigint, text, jsonb, boolean, boolean
  ),
  public.read_historical_award_approvals()
FROM boys_historical_approval_writer;

COMMIT;
