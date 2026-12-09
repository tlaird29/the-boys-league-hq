
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'boys_historical_reader'
  ) THEN
    CREATE ROLE boys_historical_reader
      NOLOGIN
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOREPLICATION
      NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'boys_historical_publisher'
  ) THEN
    CREATE ROLE boys_historical_publisher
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
  TO boys_historical_reader,
     boys_historical_publisher;

ALTER FUNCTION
  public.read_verified_manager_trophy_archive()
  SECURITY DEFINER;

ALTER FUNCTION
  public.read_verified_career_record_publication()
  SECURITY DEFINER;

REVOKE ALL ON FUNCTION
  public.read_verified_manager_trophy_archive()
  FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION
  public.read_verified_career_record_publication()
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.read_verified_manager_trophy_archive()
  TO boys_historical_reader;

GRANT EXECUTE ON FUNCTION
  public.read_verified_career_record_publication()
  TO boys_historical_reader;

CREATE OR REPLACE FUNCTION
  public.publish_verified_manager_trophy_archive(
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
  v_current_revision bigint;
  v_next_revision bigint;
  v_current_archive jsonb;
  v_current_authorization text;
BEGIN
  IF p_expected_revision IS NULL
    OR p_expected_revision < 0
    OR p_coverage_verified IS DISTINCT FROM true
    OR p_annual_awards_approved IS DISTINCT FROM true
    OR p_authorization_reference IS NULL
    OR length(trim(p_authorization_reference)) = 0
  THEN
    RAISE EXCEPTION
      'Archive publication evidence is incomplete';
  END IF;

  IF p_archive IS NULL
    OR jsonb_typeof(p_archive)
      IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_archive -> 'weekly')
      IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_archive -> 'annual')
      IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_archive -> 'superlatives')
      IS DISTINCT FROM 'array'
  THEN
    RAISE EXCEPTION
      'Invalid trophy archive structure';
  END IF;

  LOCK TABLE public.manager_trophy_archives
    IN SHARE ROW EXCLUSIVE MODE;

  SELECT
    revision,
    archive,
    authorization_reference
  INTO
    v_current_revision,
    v_current_archive,
    v_current_authorization
  FROM public.manager_trophy_archives
  WHERE status = 'published';

  v_current_revision :=
    COALESCE(v_current_revision, 0);

  IF v_current_revision <> p_expected_revision
  THEN
    RAISE EXCEPTION
      'Archive revision conflict';
  END IF;

  IF v_current_revision > 0
    AND v_current_archive = p_archive
    AND v_current_authorization =
      p_authorization_reference
  THEN
    RETURN v_current_revision;
  END IF;

  SELECT COALESCE(MAX(revision), 0) + 1
  INTO v_next_revision
  FROM public.manager_trophy_archives;

  UPDATE public.manager_trophy_archives
  SET status = 'superseded'
  WHERE status = 'published';

  INSERT INTO public.manager_trophy_archives (
    revision,
    status,
    source,
    authorization_reference,
    coverage_verified,
    annual_awards_approved,
    archive,
    created_at,
    published_at
  )
  VALUES (
    v_next_revision,
    'published',
    'yahoo',
    p_authorization_reference,
    true,
    true,
    p_archive,
    now(),
    now()
  );

  RETURN v_next_revision;
END;
$$;

REVOKE ALL ON FUNCTION
  public.publish_verified_manager_trophy_archive(
    bigint,
    text,
    jsonb,
    boolean,
    boolean
  )
  FROM PUBLIC,
       anon,
       authenticated,
       service_role,
       boys_historical_reader;

GRANT EXECUTE ON FUNCTION
  public.publish_verified_manager_trophy_archive(
    bigint,
    text,
    jsonb,
    boolean,
    boolean
  )
  TO boys_historical_publisher;

REVOKE ALL ON TABLE
  public.manager_trophy_archives
  FROM boys_historical_reader,
       boys_historical_publisher;

COMMIT;
