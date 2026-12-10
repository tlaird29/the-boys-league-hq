create table if not exists public.blti_player_catalog (
  source text primary key,
  retrieved_at timestamptz not null,
  player_count integer not null check (player_count > 0),
  players jsonb not null,
  constraint blti_catalog_array
    check (jsonb_typeof(players) = 'array'),
  constraint blti_catalog_count
    check (jsonb_array_length(players) = player_count)
);

alter table public.blti_player_catalog
enable row level security;

revoke all on public.blti_player_catalog
from public, anon, authenticated;

grant select, insert, update
on public.blti_player_catalog
to service_role;

create or replace function public.blti_save_player_catalog(
  p_retrieved_at timestamptz,
  p_players jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.blti_player_catalog (
    source,
    retrieved_at,
    player_count,
    players
  )
  values (
    'sleeper',
    p_retrieved_at,
    jsonb_array_length(p_players),
    p_players
  )
  on conflict (source) do update
  set retrieved_at = excluded.retrieved_at,
      player_count = excluded.player_count,
      players = excluded.players
  where excluded.retrieved_at >
    blti_player_catalog.retrieved_at;

  return found;
end;
$$;

revoke all on function public.blti_save_player_catalog(
  timestamptz, jsonb
) from public, anon, authenticated;

grant execute on function public.blti_save_player_catalog(
  timestamptz, jsonb
) to service_role;