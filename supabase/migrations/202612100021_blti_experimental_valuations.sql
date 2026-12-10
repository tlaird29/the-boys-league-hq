create table if not exists public.blti_experimental_valuations (
  source text primary key
    check (source = 'blti'),

  season integer not null
    check (season >= 2020),

  through_week integer not null
    check (through_week between 1 and 18),

  calculated_at timestamptz not null,

  player_count integer not null
    check (player_count >= 50),

  valued_player_count integer not null
    check (
      valued_player_count >= 50
      and valued_player_count <= player_count
    ),

  payload jsonb not null
    check (jsonb_typeof(payload) = 'object')
);

alter table public.blti_experimental_valuations
enable row level security;

revoke all on public.blti_experimental_valuations
from public, anon, authenticated;

grant select, insert, update
on public.blti_experimental_valuations
to service_role;

create or replace function public.blti_save_experimental_valuations(
  p_season integer,
  p_through_week integer,
  p_calculated_at timestamptz,
  p_payload jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_player_count integer;
  v_valued_count integer;
  v_changed integer;
begin

  if
    p_payload is null
    or p_season is null
    or p_through_week is null
    or p_calculated_at is null
    or p_season < 2020
    or p_through_week not between 1 and 18
    or p_calculated_at > now()
    or p_payload->>'status'
      is distinct from 'experimental'
    or p_payload->'officialRulingsEnabled'
      is distinct from 'false'::jsonb
    or jsonb_typeof(p_payload->'players')
      is distinct from 'array'
    or (p_payload->>'season')::integer
      is distinct from p_season
    or (p_payload->>'throughWeek')::integer
      is distinct from p_through_week
    or (p_payload->>'calculatedAt')::timestamptz
      is distinct from p_calculated_at
  then
    raise exception 'Invalid BLTI valuation snapshot';
  end if;

  v_player_count :=
    jsonb_array_length(p_payload->'players');

  select count(*)
  into v_valued_count
  from jsonb_array_elements(
    p_payload->'players'
  ) as player
  where jsonb_typeof(player->'grade') = 'number';

  if
    v_valued_count < 50
    or v_player_count <>
      (p_payload->>'playerCount')::integer
    or v_valued_count <>
      (p_payload->>'valuedPlayerCount')::integer
  then
    raise exception 'Insufficient valuation coverage';
  end if;

  insert into public.blti_experimental_valuations (
    source,
    season,
    through_week,
    calculated_at,
    player_count,
    valued_player_count,
    payload
  )
  values (
    'blti',
    p_season,
    p_through_week,
    p_calculated_at,
    v_player_count,
    v_valued_count,
    p_payload
  )
  on conflict (source)
  do update set
    season = excluded.season,
    through_week = excluded.through_week,
    calculated_at = excluded.calculated_at,
    player_count = excluded.player_count,
    valued_player_count =
      excluded.valued_player_count,
    payload = excluded.payload
  where
    excluded.calculated_at >
      blti_experimental_valuations.calculated_at

    and (
      excluded.season,
      excluded.through_week
    ) >= (
      blti_experimental_valuations.season,
      blti_experimental_valuations.through_week
    )

    and (
      excluded.season >
        blti_experimental_valuations.season

      or excluded.valued_player_count >=
        blti_experimental_valuations
          .valued_player_count * 0.85
    );

  get diagnostics v_changed = row_count;

  return v_changed > 0;

end;
$$;

revoke all on function
public.blti_save_experimental_valuations(
  integer,
  integer,
  timestamptz,
  jsonb
)
from public, anon, authenticated;

grant execute on function
public.blti_save_experimental_valuations(
  integer,
  integer,
  timestamptz,
  jsonb
)
to service_role;