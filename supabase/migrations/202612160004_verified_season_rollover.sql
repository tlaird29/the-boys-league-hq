begin;

create table if not exists public.fantasy_season_transitions (
  next_season integer primary key
    references public.fantasy_season_registry(season),

  previous_season integer not null unique
    references public.fantasy_season_registry(season),

  previous_league_key text not null,
  next_league_key text not null unique,

  archive_id uuid not null
    references public.season_archives(id),

  award_revision integer not null,

  career_snapshot_id uuid not null
    references public.career_record_snapshots(id),

  authorization_reference text not null,

  completed_at timestamptz not null default now(),

  check (next_season = previous_season + 1),

  check (next_league_key <> previous_league_key),

  foreign key (
    previous_season,
    award_revision
  )
    references public.annual_award_editions(
      season,
      revision
    )
);

alter table public.fantasy_season_transitions
  enable row level security;

revoke all
on public.fantasy_season_transitions
from public, anon, authenticated, service_role;


-- Require actual persisted finale evidence.
-- Configuration alone cannot finalize a season.

create or replace function
public.get_rollover_finalization_evidence(
  p_season integer,
  p_historical_reference text,
  p_archive_reference text,
  p_award_reference text
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$

  select coalesce(
    p_season between 2020 and 2099

    and nullif(
      trim(p_historical_reference), ''
    ) is not null

    and nullif(
      trim(p_archive_reference), ''
    ) is not null

    and nullif(
      trim(p_award_reference), ''
    ) is not null

    and exists (
      select 1
      from public.fantasy_season_registry r
      where r.season = p_season
        and r.status = 'active'
        and r.authorization_reference =
          p_historical_reference
    )

    and exists (
      select 1
      from public.season_archives a
      where a.season_year = p_season
        and a.status = 'published'
        and a.season_complete = true
        and a.historical_coverage_verified = true
        and a.standings_verified = true
        and a.player_coverage_verified = true
        and a.source_access_authorized = true
        and a.retention_authorized = true
        and a.commissioner_approved = true
        and a.participant_count = 10
        and a.authorization_evidence =
          p_archive_reference
        and a.verified_at <= now()
        and a.published_at <= now()
    )

    and exists (
      select 1
      from public.annual_award_editions a
      where a.season = p_season
        and a.status = 'published'
        and a.source = 'yahoo'
        and a.season_complete = true
        and a.historical_coverage_verified = true
        and a.authorization_reference =
          p_award_reference
        and a.approved_by is not null
        and a.approved_at <= now()
        and a.published_at <= now()
        and a.review_payload->>'status' =
          'approved'
        and a.review_payload->>'approvedBy' =
          a.approved_by
        and a.review_payload->>'season' =
          p_season::text
        and a.review_payload->>'revision' =
          a.revision::text
    )

    and exists (
      select 1
      from public.career_record_snapshots c
      where c.status = 'published'
        and c.source = 'yahoo'
        and c.start_season = 2020
        and c.through_season = p_season
        and c.seasons_verified =
          p_season - 2019
        and c.completed_championships =
          c.seasons_verified
        and c.coverage_percentage = 100
        and c.commissioner_approved = true
        and c.authorization_reference =
          p_historical_reference
        and c.verified_at <= now()
        and c.published_at <= now()
    ),

    false
  );

$$;


create or replace function
public.register_verified_next_fantasy_season(
  p_previous_season integer,
  p_previous_league_key text,
  p_next_season integer,
  p_next_league_key text,
  p_next_league_name text,
  p_historical_reference text,
  p_archive_reference text,
  p_award_reference text,
  p_discovered_at timestamptz,
  p_commissioner_verified boolean,
  p_continuity_verified boolean,
  p_next_season_finished boolean
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_previous
    public.fantasy_season_registry%rowtype;

  v_transition
    public.fantasy_season_transitions%rowtype;

  v_archive_id uuid;

  v_award_revision integer;

  v_career_snapshot_id uuid;

begin

  if
    p_previous_season is null
    or p_previous_season not between 2020 and 2099
    or p_next_season is distinct from
      p_previous_season + 1
    or p_previous_league_key is null
    or p_previous_league_key !~
      '^[0-9]+\.l\.[0-9]+$'
    or p_next_league_key is null
    or p_next_league_key !~
      '^[0-9]+\.l\.[0-9]+$'
    or p_next_league_key =
      p_previous_league_key
    or p_next_league_name is null
    or nullif(trim(p_next_league_name), '') is null
    or length(p_next_league_name) > 300
    or nullif(trim(p_historical_reference), '') is null
    or nullif(trim(p_archive_reference), '') is null
    or nullif(trim(p_award_reference), '') is null
    or p_discovered_at is null
    or p_discovered_at > now()
    or p_discovered_at <
      now() - interval '48 hours'
    or p_commissioner_verified is not true
    or p_continuity_verified is not true
    or p_next_season_finished is not false
  then
    return 'invalid';
  end if;

  perform pg_advisory_xact_lock(
    202612090016
  );

  select *
  into v_transition
  from public.fantasy_season_transitions t
  where t.next_season = p_next_season;

  if found then

    if
      v_transition.previous_season =
        p_previous_season
      and v_transition.previous_league_key =
        p_previous_league_key
      and v_transition.next_league_key =
        p_next_league_key
      and v_transition.authorization_reference =
        p_historical_reference
      and exists (
        select 1
        from public.fantasy_season_registry r
        where r.season = p_next_season
          and r.league_key = p_next_league_key
          and r.league_name = p_next_league_name
          and r.authorization_reference =
            p_historical_reference
      )
      and exists (
        select 1
        from public.season_archives a
        where a.id = v_transition.archive_id
          and a.authorization_evidence =
            p_archive_reference
      )
      and exists (
        select 1
        from public.annual_award_editions a
        where a.season =
          v_transition.previous_season
          and a.revision =
            v_transition.award_revision
          and a.authorization_reference =
            p_award_reference
      )
    then
      return 'already-registered';
    end if;

    return 'conflict';

  end if;

  select *
  into v_previous
  from public.fantasy_season_registry r
  where r.status = 'active'
  for update;

  if
    not found
    or v_previous.season <>
      p_previous_season
    or v_previous.league_key is distinct from
      p_previous_league_key
    or v_previous.authorization_reference
      is distinct from p_historical_reference
  then
    return 'conflict';
  end if;

  -- Prevent source publication revisions from
  -- changing while the transition is committed.

  lock table public.annual_award_editions
    in share mode;

  lock table public.season_archives
    in share mode;

  lock table public.career_record_snapshots
    in share mode;

  if not public.get_rollover_finalization_evidence(
    p_previous_season,
    p_historical_reference,
    p_archive_reference,
    p_award_reference
  ) then
    return 'awaiting-finalization';
  end if;

  select a.id
  into strict v_archive_id
  from public.season_archives a
  where a.season_year = p_previous_season
    and a.status = 'published';

  select a.revision
  into strict v_award_revision
  from public.annual_award_editions a
  where a.season = p_previous_season
    and a.status = 'published';

  select c.id
  into strict v_career_snapshot_id
  from public.career_record_snapshots c
  where c.status = 'published'
    and c.through_season = p_previous_season;

  update public.fantasy_season_registry r
  set archive_verified = true
  where r.season = p_previous_season
    and r.status = 'active';

  if not public.register_next_fantasy_season(
    p_previous_season,
    p_previous_league_key,
    p_next_season,
    p_next_league_key,
    p_next_league_name,
    p_historical_reference,
    p_discovered_at
  ) then
    raise exception
      'Verified season transition could not be committed.';
  end if;

  insert into public.fantasy_season_transitions (
    next_season,
    previous_season,
    previous_league_key,
    next_league_key,
    archive_id,
    award_revision,
    career_snapshot_id,
    authorization_reference
  )
  values (
    p_next_season,
    p_previous_season,
    p_previous_league_key,
    p_next_league_key,
    v_archive_id,
    v_award_revision,
    v_career_snapshot_id,
    p_historical_reference
  );

  -- No historical records are overwritten.
  -- No prior grades are copied.
  -- No newsletter jobs are created.
  -- No additional commissioner approval is created.

  return 'registered';

end;
$$;


-- Remove the older direct transition path.
-- All new rollover writes require verified evidence.

revoke execute
on function public.register_next_fantasy_season(
  integer,
  text,
  integer,
  text,
  text,
  text,
  timestamptz
)
from public, anon, authenticated, service_role;


revoke all
on function public.get_rollover_finalization_evidence(
  integer,
  text,
  text,
  text
)
from public, anon, authenticated;

grant execute
on function public.get_rollover_finalization_evidence(
  integer,
  text,
  text,
  text
)
to service_role;


revoke all
on function public.register_verified_next_fantasy_season(
  integer,
  text,
  integer,
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  boolean,
  boolean,
  boolean
)
from public, anon, authenticated;

grant execute
on function public.register_verified_next_fantasy_season(
  integer,
  text,
  integer,
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  boolean,
  boolean,
  boolean
)
to service_role;

commit;