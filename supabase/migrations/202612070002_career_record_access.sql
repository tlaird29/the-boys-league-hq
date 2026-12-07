
begin;

create or replace function
  public.store_career_record_snapshot(

    p_payload jsonb,

    p_fingerprint text,

    p_authorization_reference text

  )

returns uuid

language plpgsql

security invoker

set search_path = pg_catalog, public

as $$

declare

  snapshot_id uuid;

  existing_snapshot
    public.career_record_snapshots%rowtype;

begin

  if p_payload is null
    or jsonb_typeof(p_payload) <> 'object'
  then

    raise exception
      'A valid career record payload is required.';

  end if;

  if p_fingerprint is null
    or p_fingerprint !~ '^[a-f0-9]{64}$'
  then

    raise exception
      'A valid snapshot fingerprint is required.';

  end if;

  if p_authorization_reference is null
    or length(
      btrim(p_authorization_reference)
    ) = 0
  then

    raise exception
      'A retention authorization reference is required.';

  end if;

  if p_payload->>'schemaVersion'
    is distinct from '1'
  then

    raise exception
      'Unsupported career record schema.';

  end if;

  insert into
    public.career_record_snapshots (

      schema_version,

      fingerprint,

      start_season,

      through_season,

      seasons_verified,

      matchups_verified,

      completed_championships,

      excluded_consolation_matchups,

      coverage_percentage,

      records,

      source,

      authorization_reference
    )

  values (

    (p_payload->>'schemaVersion')::integer,

    p_fingerprint,

    (p_payload->>'startSeason')::integer,

    (p_payload->>'throughSeason')::integer,

    (p_payload->>'seasonsVerified')::integer,

    (p_payload->>'matchupsVerified')::integer,

    (p_payload->>'completedChampionships')::integer,

    (p_payload->>'excludedConsolationMatchups')::integer,

    (p_payload->>'coveragePercentage')::numeric,

    p_payload->'records',

    'yahoo',

    p_authorization_reference
  )

  on conflict (fingerprint)
    do nothing

  returning id into snapshot_id;

  if snapshot_id is not null then

    return snapshot_id;

  end if;

  select *

  into existing_snapshot

  from public.career_record_snapshots

  where fingerprint = p_fingerprint;

  if not found then

    raise exception
      'Existing snapshot could not be resolved.';

  end if;

  if

    existing_snapshot.schema_version
      is distinct from
      (p_payload->>'schemaVersion')::integer

    or existing_snapshot.start_season
      is distinct from
      (p_payload->>'startSeason')::integer

    or existing_snapshot.through_season
      is distinct from
      (p_payload->>'throughSeason')::integer

    or existing_snapshot.seasons_verified
      is distinct from
      (p_payload->>'seasonsVerified')::integer

    or existing_snapshot.matchups_verified
      is distinct from
      (p_payload->>'matchupsVerified')::integer

    or existing_snapshot.completed_championships
      is distinct from
      (p_payload->>'completedChampionships')::integer

    or existing_snapshot.excluded_consolation_matchups
      is distinct from
      (p_payload->>'excludedConsolationMatchups')::integer

    or existing_snapshot.coverage_percentage
      is distinct from
      (p_payload->>'coveragePercentage')::numeric

    or existing_snapshot.records
      is distinct from
      p_payload->'records'

    or existing_snapshot.authorization_reference
      is distinct from
      p_authorization_reference

  then

    raise exception
      'Fingerprint conflicts with existing snapshot evidence.';

  end if;

  return existing_snapshot.id;

end;

$$;

create or replace function
  public.read_published_career_record_snapshot()

returns jsonb

language sql

stable

security invoker

set search_path = pg_catalog, public

as $$

  select jsonb_build_object(

    'schemaVersion',
    schema_version,

    'revision',
    revision,

    'fingerprint',
    fingerprint,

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

    'publishedAt',
    published_at,

    'records',
    records

  )

  from public.career_record_snapshots

  where status = 'published'

    and commissioner_approved = true

    and verified_at is not null

    and published_at is not null

    and superseded_at is null

  order by revision desc

  limit 1;

$$;

revoke all privileges

  on function
    public.store_career_record_snapshot(
      jsonb,
      text,
      text
    )

  from public,
    anon,
    authenticated,
    service_role;

revoke all privileges

  on function
    public.read_published_career_record_snapshot()

  from public,
    anon,
    authenticated,
    service_role;

comment on function
  public.store_career_record_snapshot(
    jsonb,
    text,
    text
  )

is
  'Inactive career snapshot writer. Requires separate production authorization and trusted server integration.';

comment on function
  public.read_published_career_record_snapshot()

is
  'Inactive published snapshot reader. Excludes draft records and internal authorization references.';

commit;
