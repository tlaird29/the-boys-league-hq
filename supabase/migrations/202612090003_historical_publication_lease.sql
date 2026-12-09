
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

  v_revision bigint;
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
