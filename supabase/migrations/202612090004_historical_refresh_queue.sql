
BEGIN;

CREATE TABLE IF NOT EXISTS
  public.historical_refresh_queue (

    season integer NOT NULL,

    revision bigint NOT NULL,

    fingerprint text NOT NULL
      CHECK (fingerprint ~ '^[a-f0-9]{64}$'),

    status text NOT NULL
      DEFAULT 'pending'
      CHECK (
        status IN (
          'pending',
          'completed',
          'cancelled'
        )
      ),

    created_at timestamptz NOT NULL
      DEFAULT now(),

    completed_at timestamptz,

    PRIMARY KEY (season, revision),

    FOREIGN KEY (season, revision)
      REFERENCES public.historical_award_approvals(
        season, revision
      )
);

ALTER TABLE public.historical_refresh_queue
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.historical_refresh_queue
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_publisher,
     boys_historical_approval_writer;

CREATE OR REPLACE FUNCTION
  public.queue_historical_award_refresh()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN

  IF NEW.status = 'approved' THEN

    INSERT INTO public.historical_refresh_queue (
      season,
      revision,
      fingerprint
    )
    VALUES (
      NEW.season,
      NEW.revision,
      NEW.fingerprint
    )
    ON CONFLICT (season, revision)
    DO NOTHING;

  ELSIF NEW.status = 'revoked' THEN

    UPDATE public.historical_refresh_queue
    SET status = 'cancelled'
    WHERE season = NEW.season
      AND revision = NEW.revision
      AND status = 'pending';

  END IF;

  RETURN NEW;

END;
$$;

DROP TRIGGER IF EXISTS
  historical_award_refresh_trigger
ON public.historical_award_approvals;

CREATE TRIGGER historical_award_refresh_trigger

AFTER INSERT OR UPDATE OF status

ON public.historical_award_approvals

FOR EACH ROW

EXECUTE FUNCTION
  public.queue_historical_award_refresh();

INSERT INTO public.historical_refresh_queue (
  season,
  revision,
  fingerprint
)
SELECT
  season,
  revision,
  fingerprint
FROM public.historical_award_approvals
WHERE status = 'approved'
ON CONFLICT (season, revision)
DO NOTHING;

CREATE OR REPLACE FUNCTION
  public.read_pending_historical_refreshes()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'season', q.season,
        'revision', q.revision,
        'fingerprint', q.fingerprint
      )
      ORDER BY q.created_at, q.season, q.revision
    ),
    '[]'::jsonb
  )
  FROM public.historical_refresh_queue q

  JOIN public.historical_award_approvals a
    ON a.season = q.season
    AND a.revision = q.revision
    AND a.fingerprint = q.fingerprint

  WHERE q.status = 'pending'
    AND a.status = 'approved';
$$;

CREATE OR REPLACE FUNCTION
  public.complete_historical_refresh_request(
    p_season integer,
    p_revision bigint,
    p_fingerprint text
  )
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_updated integer;
BEGIN

  UPDATE public.historical_refresh_queue q

  SET
    status = 'completed',
    completed_at = clock_timestamp()

  WHERE q.season = p_season
    AND q.revision = p_revision
    AND q.fingerprint = p_fingerprint
    AND q.status = 'pending'

    AND EXISTS (

      SELECT 1

      FROM public.historical_refresh_executions e

      WHERE e.execution_key =
        concat(
          'historical-award-approval:',
          p_season, ':',
          p_revision, ':',
          p_fingerprint
        )

      AND e.status IN (
        'published',
        'unchanged'
      )

      AND e.published_revision > 0
    );

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN v_updated = 1;

END;
$$;

REVOKE ALL ON FUNCTION
  public.queue_historical_award_refresh(),
  public.read_pending_historical_refreshes(),
  public.complete_historical_refresh_request(
    integer, bigint, text
  )
FROM PUBLIC,
     anon,
     authenticated,
     service_role,
     boys_historical_reader,
     boys_historical_approval_writer;

GRANT EXECUTE ON FUNCTION
  public.read_pending_historical_refreshes(),
  public.complete_historical_refresh_request(
    integer, bigint, text
  )
TO boys_historical_publisher;

COMMIT;
