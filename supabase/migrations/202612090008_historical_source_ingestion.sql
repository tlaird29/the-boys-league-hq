
BEGIN;

DO $$
BEGIN

  IF NOT EXISTS (

    SELECT 1

    FROM pg_roles

    WHERE rolname = 'boys_historical_ingestor'

  ) THEN

    CREATE ROLE boys_historical_ingestor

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
TO boys_historical_ingestor;

REVOKE ALL ON TABLE
  public.historical_refresh_sources
FROM boys_historical_ingestor;

REVOKE ALL ON TABLE
  public.manager_trophy_archives
FROM boys_historical_ingestor;

CREATE OR REPLACE FUNCTION
  public.stage_verified_historical_source(

    p_expected_revision bigint,

    p_last_completed_season integer,

    p_authorization_reference text,

    p_archive jsonb

  )
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE

  v_current
    public.historical_refresh_sources%ROWTYPE;

  v_current_revision bigint := 0;

  v_next_revision bigint;

  v_category text;

  v_season integer;

  v_entry jsonb;

  v_old_entry jsonb;

BEGIN

  IF p_expected_revision IS NULL

    OR p_expected_revision < 0

    OR p_last_completed_season IS NULL

    OR p_last_completed_season
      NOT BETWEEN 2020 AND 2100

    OR p_authorization_reference IS NULL

    OR length(trim(p_authorization_reference)) = 0

    OR jsonb_typeof(p_archive)
      IS DISTINCT FROM 'object'

  THEN

    RAISE EXCEPTION
      'Invalid historical source configuration';

  END IF;

  FOREACH v_category IN ARRAY

    ARRAY['weekly', 'annual', 'superlatives']

  LOOP

    IF jsonb_typeof(
      p_archive -> v_category
    ) IS DISTINCT FROM 'array' THEN

      RAISE EXCEPTION
        'Invalid historical source category';

    END IF;

    IF jsonb_array_length(
      p_archive -> v_category
    ) <> p_last_completed_season - 2019 THEN

      RAISE EXCEPTION
        'Incomplete historical source coverage';

    END IF;

    FOR v_season IN
      2020..p_last_completed_season

    LOOP

      IF (

        SELECT count(*)

        FROM jsonb_array_elements(
          p_archive -> v_category
        ) AS item

        WHERE
          (item -> 'edition' ->> 'season')::integer
            = v_season

      ) <> 1 THEN

        RAISE EXCEPTION
          'Missing or duplicate historical season';

      END IF;

    END LOOP;

    FOR v_entry IN

      SELECT value

      FROM jsonb_array_elements(
        p_archive -> v_category
      )

    LOOP

      IF COALESCE(
        (v_entry ->> 'revision')::bigint,
        0
      ) <= 0

        OR v_entry -> 'edition' -> 'seasonComplete'
          IS DISTINCT FROM 'true'::jsonb

        OR v_entry -> 'edition' -> 'historicalCoverageVerified'
          IS DISTINCT FROM 'true'::jsonb

        OR v_entry -> 'edition' -> 'publicationAuthorized'
          IS DISTINCT FROM 'true'::jsonb

      THEN

        RAISE EXCEPTION
          'Unverified historical edition';

      END IF;

    END LOOP;

  END LOOP;

  LOCK TABLE public.historical_refresh_sources
    IN SHARE ROW EXCLUSIVE MODE;

  SELECT *
  INTO v_current

  FROM public.historical_refresh_sources

  WHERE status = 'verified'

  LIMIT 1;

  IF FOUND THEN

    v_current_revision :=
      v_current.source_revision;

    IF v_current.authorization_reference
      IS DISTINCT FROM trim(p_authorization_reference)

    THEN

      RAISE EXCEPTION
        'Historical authorization reference mismatch';

    END IF;

    IF p_last_completed_season
      < v_current.last_completed_season

    THEN

      RAISE EXCEPTION
        'Historical season regression';

    END IF;

  END IF;

  IF p_expected_revision
    <> v_current_revision

  THEN

    RAISE EXCEPTION
      'Historical source revision conflict';

  END IF;

  IF v_current_revision > 0 THEN

    IF v_current.archive = p_archive

      AND v_current.last_completed_season
        = p_last_completed_season

    THEN

      RETURN v_current_revision;

    END IF;

    FOREACH v_category IN ARRAY

      ARRAY['weekly', 'annual', 'superlatives']

    LOOP

      FOR v_old_entry IN

        SELECT value

        FROM jsonb_array_elements(
          v_current.archive -> v_category
        )

      LOOP

        SELECT value
        INTO v_entry

        FROM jsonb_array_elements(
          p_archive -> v_category
        )

        WHERE value -> 'edition' ->> 'season'

          = v_old_entry -> 'edition' ->> 'season';

        IF NOT FOUND THEN

          RAISE EXCEPTION
            'Historical edition removed';

        END IF;

        IF (v_entry ->> 'revision')::bigint

          < (v_old_entry ->> 'revision')::bigint

        THEN

          RAISE EXCEPTION
            'Historical edition revision regression';

        END IF;

        IF (v_entry ->> 'revision')::bigint

          = (v_old_entry ->> 'revision')::bigint

          AND v_entry <> v_old_entry

        THEN

          RAISE EXCEPTION
            'Conflicting historical edition revision';

        END IF;

      END LOOP;

    END LOOP;

  END IF;

  SELECT COALESCE(max(source_revision), 0) + 1

  INTO v_next_revision

  FROM public.historical_refresh_sources;

  UPDATE public.historical_refresh_sources

  SET status = 'superseded'

  WHERE status = 'verified';

  INSERT INTO public.historical_refresh_sources (

    source_revision,

    last_completed_season,

    authorization_reference,

    source,

    status,

    archive,

    verified_at

  )
  VALUES (

    v_next_revision,

    p_last_completed_season,

    trim(p_authorization_reference),

    'yahoo',

    'verified',

    p_archive,

    clock_timestamp()
  );

  RETURN v_next_revision;

END;
$$;

REVOKE ALL ON FUNCTION
  public.stage_verified_historical_source(
    bigint, integer, text, jsonb
  )
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_publisher,
     boys_historical_approval_writer;

GRANT EXECUTE ON FUNCTION
  public.stage_verified_historical_source(
    bigint, integer, text, jsonb
  )
TO boys_historical_ingestor;

COMMIT;
