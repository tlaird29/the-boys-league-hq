
begin;

create or replace function
  public.read_verified_career_record_publication()

returns jsonb

language sql
stable
security invoker

set search_path = pg_catalog, public

as $$

  select jsonb_build_object(

    'revision',
    revision,

    'fingerprint',
    fingerprint,

    'source',
    source,

    'status',
    status,

    'commissionerApproved',
    commissioner_approved,

    'authorizationReference',
    authorization_reference,

    'verifiedAt',
    verified_at,

    'publishedAt',
    published_at,

    'payload',
    jsonb_build_object(

      'schemaVersion',
      schema_version,

      'startSeason',
      start_season,

      'throughSeason',
      through_season,

      'seasonsVerified',
      seasons_verified,

      'matchupsVerified',
      matchups_verified,

      'completedChampionships',
      completed_championships,

      'excludedConsolationMatchups',
      excluded_consolation_matchups,

      'coveragePercentage',
      coverage_percentage,

      'records',
      records
    )
  )

  from public.career_record_snapshots

  where status = 'published'

    and source = 'yahoo'

    and commissioner_approved = true

    and verified_at is not null

    and published_at is not null

    and superseded_at is null

    and coverage_percentage = 100

    and length(
      btrim(authorization_reference)
    ) > 0

  order by revision desc

  limit 1;

$$;

revoke all privileges

  on function
    public.read_verified_career_record_publication()

  from public,
    anon,
    authenticated,
    service_role;

comment on function
  public.read_verified_career_record_publication()

is

  'Private historical publication reader. Returns approved snapshot evidence for trusted server-side verification. Production access remains disabled pending authorization.';

commit;
