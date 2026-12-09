
BEGIN;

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

  v_approval_request boolean := false;

BEGIN

  IF p_execution_key IS NULL
    OR length(p_execution_key)
      NOT BETWEEN 1 AND 160
    OR p_execution_token IS NULL
  THEN

    RAISE EXCEPTION
      'Invalid historical execution claim';

  END IF;

  IF p_execution_key LIKE
    'historical-award-approval:%'
  THEN

    SELECT EXISTS (

      SELECT 1

      FROM public.historical_refresh_queue q

      JOIN public.historical_award_approvals a
        ON a.season = q.season
        AND a.revision = q.revision
        AND a.fingerprint = q.fingerprint

      WHERE q.status = 'pending'
        AND a.status = 'approved'

        AND p_execution_key = concat(
          'historical-award-approval:',
          q.season, ':',
          q.revision, ':',
          q.fingerprint
        )

    )
    INTO v_approval_request;

    IF NOT v_approval_request THEN

      RETURN false;

    END IF;

  END IF;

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

    clock_timestamp() + interval '15 minutes'

  )

  ON CONFLICT (execution_key)

  DO UPDATE SET

    execution_token = EXCLUDED.execution_token,

    status = 'running',

    attempts = CASE

      WHEN historical_refresh_executions.status IN (
        'awaiting-approval',
        'needs-review'
      )

      THEN 1

      ELSE historical_refresh_executions.attempts + 1

    END,

    started_at = clock_timestamp(),

    lease_expires_at =
      clock_timestamp() + interval '15 minutes',

    finished_at = NULL,

    published_revision = NULL

  WHERE

    (

      historical_refresh_executions.attempts < 3

      AND (

        historical_refresh_executions.status = 'failed'

        OR (

          historical_refresh_executions.status = 'running'

          AND historical_refresh_executions.lease_expires_at
            <= clock_timestamp()

        )
      )
    )

    OR (

      v_approval_request

      AND historical_refresh_executions.status IN (
        'awaiting-approval',
        'needs-review'
      )

      AND historical_refresh_executions.finished_at
        <= clock_timestamp() - interval '1 hour'

    );

  GET DIAGNOSTICS
    v_claimed = ROW_COUNT;

  RETURN v_claimed = 1;

END;
$$;

REVOKE ALL ON FUNCTION
  public.claim_historical_refresh(text, uuid)
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_approval_writer;

GRANT EXECUTE ON FUNCTION
  public.claim_historical_refresh(text, uuid)
TO boys_historical_publisher;

COMMIT;
