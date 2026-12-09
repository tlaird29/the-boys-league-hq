
BEGIN;

CREATE TABLE IF NOT EXISTS
  public.historical_award_approvals (

    season integer NOT NULL
      CHECK (season BETWEEN 2020 AND 2100),

    revision bigint NOT NULL
      CHECK (revision > 0),

    fingerprint text NOT NULL
      CHECK (fingerprint ~ '^[a-f0-9]{64}$'),

    approved_by text NOT NULL
      CHECK (length(trim(approved_by)) > 0),

    approved_at timestamptz NOT NULL
      DEFAULT now(),

    status text NOT NULL
      DEFAULT 'approved'
      CHECK (status IN ('approved', 'revoked')),

    revoked_at timestamptz,

    PRIMARY KEY (season, revision),

    CHECK (
      (status = 'approved' AND revoked_at IS NULL)
      OR
      (status = 'revoked' AND revoked_at IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS
  public.historical_refresh_executions (

    execution_key text PRIMARY KEY
      CHECK (
        length(execution_key) BETWEEN 1 AND 160
      ),

    execution_token uuid NOT NULL,

    status text NOT NULL
      CHECK (
        status IN (
          'running',
          'published',
          'unchanged',
          'blocked',
          'awaiting-approval',
          'needs-review',
          'failed'
        )
      ),

    attempts integer NOT NULL
      DEFAULT 1
      CHECK (attempts > 0),

    started_at timestamptz NOT NULL
      DEFAULT now(),

    lease_expires_at timestamptz NOT NULL,

    finished_at timestamptz,

    published_revision bigint
      CHECK (published_revision > 0)
);

ALTER TABLE public.historical_award_approvals
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.historical_refresh_executions
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.historical_award_approvals,
  public.historical_refresh_executions
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_publisher;

CREATE OR REPLACE FUNCTION
  public.claim_historical_refresh(
    p_execution_key text,
    p_execution_token uuid
  )
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_claimed integer;
BEGIN

  INSERT INTO public.historical_refresh_executions (
    execution_key,
    execution_token,
    status,
    lease_expires_at
  )
  VALUES (
    p_execution_key,
    p_execution_token,
    'running',
    now() + interval '15 minutes'
  )

  ON CONFLICT (execution_key)
  DO UPDATE SET
    execution_token = EXCLUDED.execution_token,
    status = 'running',
    attempts =
      historical_refresh_executions.attempts + 1,
    started_at = now(),
    lease_expires_at =
      now() + interval '15 minutes',
    finished_at = NULL,
    published_revision = NULL

  WHERE
    historical_refresh_executions.attempts < 3
    AND (
      historical_refresh_executions.status = 'failed'
      OR (
        historical_refresh_executions.status = 'running'
        AND historical_refresh_executions.lease_expires_at
          <= now()
      )
    );

  GET DIAGNOSTICS v_claimed = ROW_COUNT;

  RETURN v_claimed = 1;

END;
$$;

CREATE OR REPLACE FUNCTION
  public.finish_historical_refresh(
    p_execution_key text,
    p_execution_token uuid,
    p_status text,
    p_revision bigint
  )
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_finished integer;
BEGIN

  IF p_status IS NULL OR p_status NOT IN (
    'published',
    'unchanged',
    'blocked',
    'awaiting-approval',
    'needs-review',
    'failed'
  ) THEN
    RAISE EXCEPTION 'Invalid execution status';
  END IF;

  IF p_status IN ('published', 'unchanged')
    AND (
      p_revision IS NULL
      OR p_revision <= 0
    )
  THEN
    RAISE EXCEPTION 'Publication revision required';
  END IF;

  UPDATE public.historical_refresh_executions
  SET
    status = p_status,
    published_revision = p_revision,
    finished_at = now()
  WHERE execution_key = p_execution_key
    AND execution_token = p_execution_token
    AND status = 'running'
    AND lease_expires_at > now();

  GET DIAGNOSTICS v_finished = ROW_COUNT;

  RETURN v_finished = 1;

END;
$$;

CREATE OR REPLACE FUNCTION
  public.read_historical_award_approvals()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'season', season,
        'revision', revision,
        'fingerprint', fingerprint,
        'approvedAt', approved_at,
        'approvedBy', approved_by,
        'status', status
      )
      ORDER BY season, revision
    ),
    '[]'::jsonb
  )
  FROM public.historical_award_approvals;
$$;

REVOKE ALL ON FUNCTION
  public.claim_historical_refresh(text, uuid),
  public.finish_historical_refresh(
    text, uuid, text, bigint
  ),
  public.read_historical_award_approvals()
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader;

GRANT EXECUTE ON FUNCTION
  public.claim_historical_refresh(text, uuid),
  public.finish_historical_refresh(
    text, uuid, text, bigint
  ),
  public.read_historical_award_approvals()
TO boys_historical_publisher;

COMMIT;
