
BEGIN;

CREATE TABLE IF NOT EXISTS public.manager_trophy_archives (
  revision bigint PRIMARY KEY,

  status text NOT NULL DEFAULT 'draft'
    CHECK (
      status IN (
        'draft',
        'published',
        'superseded'
      )
    ),

  source text NOT NULL
    CHECK (source = 'yahoo'),

  authorization_reference text NOT NULL
    CHECK (
      length(trim(authorization_reference)) > 0
    ),

  coverage_verified boolean NOT NULL
    DEFAULT false,

  annual_awards_approved boolean NOT NULL
    DEFAULT false,

  archive jsonb NOT NULL,

  created_at timestamptz NOT NULL
    DEFAULT now(),

  published_at timestamptz,

  CHECK (revision > 0),

  CHECK (
    jsonb_typeof(archive) = 'object'
    AND archive ? 'weekly'
    AND archive ? 'annual'
    AND archive ? 'superlatives'
    AND jsonb_typeof(archive -> 'weekly') = 'array'
    AND jsonb_typeof(archive -> 'annual') = 'array'
    AND jsonb_typeof(archive -> 'superlatives') = 'array'
  ),

  CHECK (
    status <> 'published'
    OR (
      coverage_verified = true
      AND annual_awards_approved = true
      AND published_at IS NOT NULL
      AND published_at >= created_at
    )
  )
);

ALTER TABLE public.manager_trophy_archives
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL
  ON TABLE public.manager_trophy_archives
  FROM PUBLIC, anon, authenticated, service_role;

CREATE UNIQUE INDEX IF NOT EXISTS
  manager_trophy_single_published_archive
  ON public.manager_trophy_archives (status)
  WHERE status = 'published';

CREATE OR REPLACE FUNCTION
  public.read_verified_manager_trophy_archive()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT archive
  FROM public.manager_trophy_archives
  WHERE status = 'published'
    AND source = 'yahoo'
    AND coverage_verified = true
    AND annual_awards_approved = true
    AND published_at IS NOT NULL
    AND published_at <= now()
    AND length(trim(authorization_reference)) > 0
  ORDER BY revision DESC
  LIMIT 1;
$$;

REVOKE ALL
  ON FUNCTION
    public.read_verified_manager_trophy_archive()
  FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
