
begin;

create table if not exists
  public.career_record_snapshots (

  id uuid primary key
    default gen_random_uuid(),

  schema_version integer not null
    default 1,

  revision bigint generated always
    as identity unique,

  fingerprint text not null unique,

  start_season integer not null,

  through_season integer not null,

  seasons_verified integer not null,

  matchups_verified integer not null,

  completed_championships integer not null,

  excluded_consolation_matchups integer not null,

  coverage_percentage numeric not null,

  records jsonb not null,

  source text not null,

  authorization_reference text not null,

  status text not null
    default 'draft',

  commissioner_approved boolean not null
    default false,

  created_at timestamptz not null
    default now(),

  verified_at timestamptz,

  published_at timestamptz,

  superseded_at timestamptz,

  constraint career_snapshot_schema_version
    check (schema_version = 1),

  constraint career_snapshot_fingerprint
    check (
      fingerprint ~ '^[a-f0-9]{64}$'
    ),

  constraint career_snapshot_start_season
    check (start_season = 2020),

  constraint career_snapshot_season_range
    check (
      through_season >= start_season
    ),

  constraint career_snapshot_season_coverage
    check (
      seasons_verified =
        through_season - start_season + 1
    ),

  constraint career_snapshot_matchup_count
    check (matchups_verified > 0),

  constraint career_snapshot_championship_count
    check (
      completed_championships >= 0
      and completed_championships
        <= seasons_verified
    ),

  constraint career_snapshot_consolation_count
    check (
      excluded_consolation_matchups >= 0
    ),

  constraint career_snapshot_complete_coverage
    check (
      coverage_percentage = 100
    ),

  constraint career_snapshot_records_object
    check (
      jsonb_typeof(records) = 'object'
      and records <> '{}'::jsonb
    ),

  constraint career_snapshot_source
    check (source = 'yahoo'),

  constraint career_snapshot_authorization
    check (
      length(
        btrim(authorization_reference)
      ) > 0
    ),

  constraint career_snapshot_status
    check (
      status in (
        'draft',
        'verified',
        'published',
        'superseded'
      )
    ),

  constraint career_snapshot_publication
    check (

      (
        status = 'draft'
        and commissioner_approved = false
        and verified_at is null
        and published_at is null
        and superseded_at is null
      )

      or

      (
        status = 'verified'
        and commissioner_approved = false
        and verified_at is not null
        and published_at is null
        and superseded_at is null
      )

      or

      (
        status = 'published'
        and commissioner_approved = true
        and verified_at is not null
        and published_at is not null
        and superseded_at is null
      )

      or

      (
        status = 'superseded'
        and commissioner_approved = true
        and verified_at is not null
        and published_at is not null
        and superseded_at is not null
      )
    ),

  constraint career_snapshot_timestamp_order
    check (

      (
        verified_at is null
        or verified_at >= created_at
      )

      and

      (
        published_at is null
        or published_at >= verified_at
      )

      and

      (
        superseded_at is null
        or superseded_at >= published_at
      )
    )
);

create unique index if not exists
  career_record_single_published_snapshot

  on public.career_record_snapshots
    (status)

  where status = 'published';

create index if not exists
  career_record_snapshot_revision_index

  on public.career_record_snapshots
    (revision desc);

create index if not exists
  career_record_snapshot_season_index

  on public.career_record_snapshots
    (through_season desc);

alter table
  public.career_record_snapshots

  enable row level security;

alter table
  public.career_record_snapshots

  force row level security;

revoke all privileges

  on table
    public.career_record_snapshots

  from public,
    anon,
    authenticated,
    service_role;

revoke all privileges

  on sequence
    public.career_record_snapshots_revision_seq

  from public,
    anon,
    authenticated,
    service_role;

comment on table
  public.career_record_snapshots

  is
  'Private versioned career statistics. Production writes and publication require separate authorization and controlled database functions.';

comment on column
  public.career_record_snapshots.fingerprint

  is
  'SHA-256 fingerprint of the canonical career record payload.';

comment on column
  public.career_record_snapshots.authorization_reference

  is
  'Non-secret reference to verified source retention authorization.';

commit;
