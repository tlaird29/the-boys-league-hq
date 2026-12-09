
BEGIN;

CREATE OR REPLACE FUNCTION
  public.publish_leased_manager_trophy_archive(
    p_execution_key text,
    p_execution_token uuid,
    p_expected_revision bigint,
    p_authorization_reference text,
    p_archive jsonb,
    p_coverage_verified boolean,
    p_annual_awards_approved boolean
  )
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE

  v_execution
    public.historical_refresh_executions%ROWTYPE;

  v_entry jsonb;

  v_season integer;

  v_award_revision bigint;

  v_revision bigint;

  v_approval_count integer := 0;

BEGIN

  SELECT *
  INTO v_execution

  FROM public.historical_refresh_executions

  WHERE execution_key = p_execution_key

  FOR UPDATE;

  IF NOT FOUND THEN

    RAISE EXCEPTION
      'Historical execution not found';

  END IF;

  IF v_execution.execution_token
      IS DISTINCT FROM p_execution_token

    OR v_execution.status <> 'running'

    OR v_execution.lease_expires_at
      <= clock_timestamp()

  THEN

    RAISE EXCEPTION
      'Historical execution lease is invalid';

  END IF;

  IF p_coverage_verified IS DISTINCT FROM true

    OR p_annual_awards_approved
      IS DISTINCT FROM true

    OR jsonb_typeof(p_archive)
      IS DISTINCT FROM 'object'

    OR jsonb_typeof(p_archive -> 'annual')
      IS DISTINCT FROM 'array'

  THEN

    RAISE EXCEPTION
      'Historical approval evidence required';

  END IF;

  IF jsonb_array_length(
    p_archive -> 'annual'
  ) = 0 THEN

    RAISE EXCEPTION
      'Annual award editions unavailable';

  END IF;

  LOCK TABLE public.historical_award_approvals
    IN SHARE MODE;

  FOR v_entry IN

    SELECT value

    FROM jsonb_array_elements(
      p_archive -> 'annual'
    )

  LOOP

    v_season :=
      (v_entry -> 'edition' ->> 'season')::integer;

    v_award_revision :=
      (v_entry ->> 'revision')::bigint;

    IF v_season IS NULL

      OR v_season NOT BETWEEN 2020 AND 2100

      OR v_award_revision IS NULL

      OR v_award_revision <= 0

    THEN

      RAISE EXCEPTION
        'Invalid annual award revision';

    END IF;

    IF NOT EXISTS (

      SELECT 1

      FROM public.historical_award_approvals

      WHERE season = v_season

        AND revision = v_award_revision

        AND status = 'approved'

        AND approved_at <= clock_timestamp()

    ) THEN

      RAISE EXCEPTION
        'Annual award approval missing or revoked';

    END IF;

    v_approval_count :=
      v_approval_count + 1;

  END LOOP;

  IF v_approval_count <> (

    SELECT count(DISTINCT
      value -> 'edition' ->> 'season'
    )

    FROM jsonb_array_elements(
      p_archive -> 'annual'
    )

  ) THEN

    RAISE EXCEPTION
      'Duplicate annual award editions';

  END IF;

  IF p_execution_key LIKE
    'historical-award-approval:%'

  THEN

    IF NOT EXISTS (

      SELECT 1

      FROM public.historical_award_approvals a

      JOIN public.historical_refresh_queue q

        ON q.season = a.season

        AND q.revision = a.revision

        AND q.fingerprint = a.fingerprint

      WHERE a.status = 'approved'

        AND q.status = 'pending'

        AND p_execution_key = concat(

          'historical-award-approval:',

          a.season, ':',

          a.revision, ':',

          a.fingerprint

        )

    ) THEN

      RAISE EXCEPTION
        'Approval refresh request is no longer valid';

    END IF;

  END IF;

  v_revision :=
    public.publish_verified_manager_trophy_archive(

      p_expected_revision,

      p_authorization_reference,

      p_archive,

      p_coverage_verified,

      p_annual_awards_approved
    );

  IF v_execution.lease_expires_at
    <= clock_timestamp()

  THEN

    RAISE EXCEPTION
      'Historical execution lease expired';

  END IF;

  RETURN v_revision;

END;
$$;

REVOKE ALL ON FUNCTION
  public.publish_leased_manager_trophy_archive(
    text, uuid, bigint, text,
    jsonb, boolean, boolean
  )
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_approval_writer;

GRANT EXECUTE ON FUNCTION
  public.publish_leased_manager_trophy_archive(
    text, uuid, bigint, text,
    jsonb, boolean, boolean
  )
TO boys_historical_publisher;

REVOKE EXECUTE ON FUNCTION
  public.publish_verified_manager_trophy_archive(
    bigint, text, jsonb, boolean, boolean
  )
FROM boys_historical_publisher;

COMMIT;
