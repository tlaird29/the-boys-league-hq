
BEGIN;

CREATE TABLE IF NOT EXISTS
  public.historical_refresh_sources (

    source_revision bigint PRIMARY KEY
      CHECK (source_revision > 0),

    last_completed_season integer NOT NULL
      CHECK (
        last_completed_season BETWEEN 2020 AND 2100
      ),

    authorization_reference text NOT NULL
      CHECK (
        length(trim(authorization_reference)) > 0
      ),

    source text NOT NULL DEFAULT 'yahoo'
      CHECK (source = 'yahoo'),

    status text NOT NULL DEFAULT 'draft'
      CHECK (
        status IN (
          'draft',
          'verified',
          'superseded'
        )
      ),

    archive jsonb NOT NULL,

    created_at timestamptz NOT NULL
      DEFAULT now(),

    verified_at timestamptz,

    CHECK (

      jsonb_typeof(archive) = 'object'

      AND archive ? 'weekly'

      AND archive ? 'annual'

      AND archive ? 'superlatives'

      AND jsonb_typeof(
        archive -> 'weekly'
      ) = 'array'

      AND jsonb_typeof(
        archive -> 'annual'
      ) = 'array'

      AND jsonb_typeof(
        archive -> 'superlatives'
      ) = 'array'
    ),

    CHECK (

      status <> 'verified'

      OR (

        verified_at IS NOT NULL

        AND verified_at >= created_at
      )
    )
  );

ALTER TABLE public.historical_refresh_sources
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.historical_refresh_sources
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_publisher,
     boys_historical_approval_writer;

CREATE UNIQUE INDEX IF NOT EXISTS
  historical_refresh_single_verified_source

ON public.historical_refresh_sources (status)

WHERE status = 'verified';

CREATE OR REPLACE FUNCTION
  public.read_historical_refresh_source(
    p_authorization_reference text
  )
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$

  SELECT jsonb_build_object(

    'sourceRevision',
      source_revision::text,

    'lastCompletedSeason',
      last_completed_season,

    'archive',
      archive

  )

  FROM public.historical_refresh_sources

  WHERE status = 'verified'

    AND source = 'yahoo'

    AND authorization_reference =
      p_authorization_reference

    AND verified_at IS NOT NULL

    AND verified_at <= now()

  ORDER BY source_revision DESC

  LIMIT 1;

$$;

CREATE OR REPLACE FUNCTION
  public.read_published_trophy_revision(
    p_authorization_reference text
  )
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE

  v_archive
    public.manager_trophy_archives%ROWTYPE;

BEGIN

  SELECT *
  INTO v_archive

  FROM public.manager_trophy_archives

  WHERE status = 'published'

  LIMIT 1;

  IF NOT FOUND THEN

    RETURN NULL;

  END IF;

  IF v_archive.source <> 'yahoo'

    OR v_archive.authorization_reference
      IS DISTINCT FROM p_authorization_reference

    OR v_archive.coverage_verified
      IS DISTINCT FROM true

    OR v_archive.annual_awards_approved
      IS DISTINCT FROM true

    OR v_archive.published_at IS NULL

    OR v_archive.published_at > now()

  THEN

    RAISE EXCEPTION
      'Published historical archive is unavailable';

  END IF;

  RETURN jsonb_build_object(

    'revision',
      v_archive.revision::text,

    'archive',
      v_archive.archive
  );

END;
$$;

REVOKE ALL ON FUNCTION
  public.read_historical_refresh_source(text)
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_approval_writer;

REVOKE ALL ON FUNCTION
  public.read_published_trophy_revision(text)
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_approval_writer;

GRANT EXECUTE ON FUNCTION
  public.read_historical_refresh_source(text)
TO boys_historical_publisher;

GRANT EXECUTE ON FUNCTION
  public.read_published_trophy_revision(text)
TO boys_historical_publisher;

COMMIT;
