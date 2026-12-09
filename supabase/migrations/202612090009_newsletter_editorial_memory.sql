
CREATE TABLE IF NOT EXISTS public.newsletter_editorial_memory (
  season integer NOT NULL
    CHECK (season BETWEEN 2020 AND 2100),

  week integer NOT NULL
    CHECK (week BETWEEN 1 AND 18),

  revision bigint NOT NULL
    CHECK (revision > 0),

  publication_reference text NOT NULL
    CHECK (
      length(trim(publication_reference))
      BETWEEN 1 AND 200
    ),

  storyline_keys text[] NOT NULL
    DEFAULT ARRAY[]::text[],

  punchlines text[] NOT NULL
    DEFAULT ARRAY[]::text[],

  opening text NOT NULL DEFAULT '',

  published_at timestamptz NOT NULL,

  recorded_at timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (season, week),

  CHECK (cardinality(storyline_keys) <= 8),
  CHECK (cardinality(punchlines) <= 40),
  CHECK (length(opening) <= 1000),
  CHECK (published_at <= recorded_at)
);

ALTER TABLE public.newsletter_editorial_memory
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL
  ON public.newsletter_editorial_memory
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
  ON public.newsletter_editorial_memory
  TO service_role;

CREATE OR REPLACE FUNCTION
  public.record_newsletter_editorial_memory(
    p_season integer,
    p_week integer,
    p_revision bigint,
    p_publication_reference text,
    p_storyline_keys text[],
    p_punchlines text[],
    p_opening text,
    p_published_at timestamptz
  )
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  existing public.newsletter_editorial_memory%ROWTYPE;
BEGIN
  IF p_season IS NULL
    OR p_season NOT BETWEEN 2020 AND 2100
    OR p_week IS NULL
    OR p_week NOT BETWEEN 1 AND 18
    OR p_revision IS NULL
    OR p_revision < 1
    OR p_publication_reference IS NULL
    OR length(trim(p_publication_reference))
      NOT BETWEEN 1 AND 200
    OR p_storyline_keys IS NULL
    OR p_punchlines IS NULL
    OR p_opening IS NULL
    OR p_published_at IS NULL
    OR p_published_at > now()
    OR cardinality(p_storyline_keys) > 8
    OR cardinality(p_punchlines) > 40
    OR length(p_opening) > 1000
  THEN
    RAISE EXCEPTION 'Invalid newsletter memory';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_storyline_keys) AS item(value)
    WHERE value IS NULL
      OR length(trim(value)) NOT BETWEEN 1 AND 200
  ) OR EXISTS (
    SELECT 1
    FROM unnest(p_punchlines) AS item(value)
    WHERE value IS NULL
      OR length(trim(value)) NOT BETWEEN 1 AND 500
  ) THEN
    RAISE EXCEPTION 'Invalid editorial memory item';
  END IF;

  IF (
    SELECT count(DISTINCT value)
    FROM unnest(p_storyline_keys) AS item(value)
  ) <> cardinality(p_storyline_keys) THEN
    RAISE EXCEPTION 'Duplicate storyline keys';
  END IF;

  PERFORM pg_advisory_xact_lock(
    p_season,
    p_week
  );

  SELECT *
  INTO existing
  FROM public.newsletter_editorial_memory
  WHERE season = p_season
    AND week = p_week
  FOR UPDATE;

  IF FOUND THEN

    IF existing.revision > p_revision THEN
      RAISE EXCEPTION 'Stale newsletter revision';
    END IF;

    IF existing.revision = p_revision THEN

      IF existing.publication_reference
          IS DISTINCT FROM p_publication_reference
        OR existing.storyline_keys
          IS DISTINCT FROM p_storyline_keys
        OR existing.punchlines
          IS DISTINCT FROM p_punchlines
        OR existing.opening
          IS DISTINCT FROM p_opening
        OR existing.published_at
          IS DISTINCT FROM p_published_at
      THEN
        RAISE EXCEPTION 'Conflicting newsletter revision';
      END IF;

      RETURN false;
    END IF;

  END IF;

  INSERT INTO public.newsletter_editorial_memory (
    season,
    week,
    revision,
    publication_reference,
    storyline_keys,
    punchlines,
    opening,
    published_at
  )
  VALUES (
    p_season,
    p_week,
    p_revision,
    p_publication_reference,
    p_storyline_keys,
    p_punchlines,
    p_opening,
    p_published_at
  )
  ON CONFLICT (season, week)
  DO UPDATE SET
    revision = EXCLUDED.revision,
    publication_reference =
      EXCLUDED.publication_reference,
    storyline_keys = EXCLUDED.storyline_keys,
    punchlines = EXCLUDED.punchlines,
    opening = EXCLUDED.opening,
    published_at = EXCLUDED.published_at,
    recorded_at = now();

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION
  public.record_newsletter_editorial_memory(
    integer,
    integer,
    bigint,
    text,
    text[],
    text[],
    text,
    timestamptz
  )
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.record_newsletter_editorial_memory(
    integer,
    integer,
    bigint,
    text,
    text[],
    text[],
    text,
    timestamptz
  )
TO service_role;
