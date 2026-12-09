
create table if not exists
public.fantasy_season_registry (
  season integer primary key
    check (season between 2020 and 2100),

  league_key text not null unique
    check (
      league_key ~ '^[0-9]+\.l\.[0-9]+$'
    ),

  league_name text not null
    check (
      length(trim(league_name)) > 0
    ),

  status text not null
    check (
      status in ('active', 'archived')
    ),

  archive_verified boolean not null
    default false,

  authorization_reference text not null
    check (
      length(trim(authorization_reference)) > 0
    ),

  discovered_at timestamptz not null,

  registered_at timestamptz not null
    default now(),

  archived_at timestamptz,

  check (
    status <> 'archived'
    or (
      archive_verified
      and archived_at is not null
    )
  )
);

create unique index if not exists
fantasy_single_active_season
on public.fantasy_season_registry (status)
where status = 'active';

alter table public.fantasy_season_registry
  enable row level security;

revoke all
on public.fantasy_season_registry
from public, anon, authenticated, service_role;

grant select
on public.fantasy_season_registry
to service_role;

create or replace function
public.register_next_fantasy_season(
  p_previous_season integer,
  p_previous_league_key text,
  p_next_season integer,
  p_next_league_key text,
  p_next_league_name text,
  p_authorization_reference text,
  p_discovered_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_record record;
begin
  perform pg_advisory_xact_lock(
    202612090016
  );

  if
    p_previous_season is null
    or p_next_season is null
    or p_next_season <>
      p_previous_season + 1
    or p_next_season > 2100
    or p_next_league_key is null
    or p_next_league_key !~
      '^[0-9]+\.l\.[0-9]+$'
    or p_next_league_name is null
    or length(trim(p_next_league_name)) = 0
    or p_authorization_reference is null
    or length(
      trim(p_authorization_reference)
    ) = 0
    or p_discovered_at is null
    or p_discovered_at > now()
    or p_discovered_at <
      now() - interval '48 hours'
  then
    return false;
  end if;

  select *
  into current_record
  from public.fantasy_season_registry
  where status = 'active'
  for update;

  if not found then
    return false;
  end if;

  if
    current_record.season <>
      p_previous_season
    or current_record.league_key
      is distinct from p_previous_league_key
    or current_record.archive_verified
      is not true
  then
    return false;
  end if;

  if exists (
    select 1
    from public.fantasy_season_registry
    where season >= p_next_season
       or league_key = p_next_league_key
  ) then
    return false;
  end if;

  if (
    select count(*)
    from public.fantasy_season_registry
    where season between
      2020 and p_previous_season
  ) <> p_previous_season - 2019 then
    return false;
  end if;

  if exists (
    select 1
    from public.fantasy_season_registry
    where season < p_previous_season
      and (
        status <> 'archived'
        or archive_verified is not true
      )
  ) then
    return false;
  end if;

  update public.fantasy_season_registry
  set
    status = 'archived',
    archived_at = now()
  where season = p_previous_season;

  insert into public.fantasy_season_registry (
    season,
    league_key,
    league_name,
    status,
    archive_verified,
    authorization_reference,
    discovered_at
  )
  values (
    p_next_season,
    p_next_league_key,
    p_next_league_name,
    'active',
    false,
    p_authorization_reference,
    p_discovered_at
  );

  return true;
end;
$$;

revoke all
on function public.register_next_fantasy_season(
  integer,
  text,
  integer,
  text,
  text,
  text,
  timestamptz
)
from public, anon, authenticated;

grant execute
on function public.register_next_fantasy_season(
  integer,
  text,
  integer,
  text,
  text,
  text,
  timestamptz
)
to service_role;
