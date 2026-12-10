create table if not exists public.blti_nfl_performance (
  source text not null,
  season integer not null check (season >= 2020),
  through_week integer not null
    check (through_week between 1 and 18),
  retrieved_at timestamptz not null,
  source_last_modified text,
  player_count integer not null
    check (player_count > 0),
  identity_coverage numeric not null
    check (identity_coverage between 90 and 100),
  payload jsonb not null,
  primary key (source, season, through_week),
  check (source = 'nflverse'),
  check (jsonb_typeof(payload) = 'object')
);

alter table public.blti_nfl_performance
enable row level security;

revoke all on public.blti_nfl_performance
from public, anon, authenticated;

grant select, insert, update
on public.blti_nfl_performance
to service_role;

create or replace function public.blti_save_nfl_performance(
  p_season integer,
  p_through_week integer,
  p_retrieved_at timestamptz,
  p_source_last_modified text,
  p_identity_coverage numeric,
  p_payload jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_player_count integer;
  v_rows integer;
begin
  if jsonb_typeof(p_payload->'players')
      is distinct from 'array'
    or p_payload->>'status'
      is distinct from 'experimental'
    or p_payload->>'source'
      is distinct from 'nflverse'
    or p_payload->>'officialRulingsEnabled'
      is distinct from 'false'
    or p_payload->>'season'
      is distinct from p_season::text
    or p_payload->>'throughWeek'
      is distinct from p_through_week::text
  then
    raise exception 'Invalid performance snapshot';
  end if;

  v_player_count :=
    jsonb_array_length(p_payload->'players');

  if v_player_count < 1
    or p_identity_coverage < 90
    or p_identity_coverage > 100
  then
    raise exception 'Insufficient performance coverage';
  end if;

  insert into public.blti_nfl_performance (
    source,
    season,
    through_week,
    retrieved_at,
    source_last_modified,
    player_count,
    identity_coverage,
    payload
  )
  values (
    'nflverse',
    p_season,
    p_through_week,
    p_retrieved_at,
    p_source_last_modified,
    v_player_count,
    p_identity_coverage,
    p_payload
  )
  on conflict (source, season, through_week)
  do update set
    retrieved_at = excluded.retrieved_at,
    source_last_modified =
      excluded.source_last_modified,
    player_count = excluded.player_count,
    identity_coverage =
      excluded.identity_coverage,
    payload = excluded.payload
  where
    excluded.retrieved_at >
      blti_nfl_performance.retrieved_at
    and excluded.player_count >=
      blti_nfl_performance.player_count * 0.90;

  get diagnostics v_rows = row_count;

  return v_rows > 0;
end;
$$;

revoke all on function
public.blti_save_nfl_performance(
  integer,
  integer,
  timestamptz,
  text,
  numeric,
  jsonb
)
from public, anon, authenticated;

grant execute on function
public.blti_save_nfl_performance(
  integer,
  integer,
  timestamptz,
  text,
  numeric,
  jsonb
)
to service_role;