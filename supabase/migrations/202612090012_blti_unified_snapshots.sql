
create table if not exists public.blti_unified_snapshots (
  snapshot_id text primary key,

  season integer not null
    check (season between 2020 and 2100),

  league_key text not null
    check (length(trim(league_key)) > 0),

  through_week integer not null
    check (through_week between 0 and 18),

  calculated_at timestamptz not null,

  formula_version text not null
    check (formula_version = '3.0.0'),

  source_authorization_reference text not null
    check (
      length(trim(source_authorization_reference)) > 0
    ),

  payload jsonb not null
    check (jsonb_typeof(payload) = 'object'),

  payload_hash text not null
    check (payload_hash ~ '^[a-f0-9]{64}$'),

  created_at timestamptz not null default now(),

  constraint blti_snapshot_identity_matches
    check (
      (payload ->> 'snapshotId')
        is not distinct from snapshot_id
      and
      (payload ->> 'season')
        is not distinct from season::text
      and
      (payload ->> 'leagueKey')
        is not distinct from league_key
      and
      (payload ->> 'throughWeek')
        is not distinct from through_week::text
    ),

  constraint blti_snapshot_authorization_required
    check (
      payload -> 'sourceAuthorized'
        is not distinct from 'true'::jsonb
      and
      payload -> 'publicationAuthorized'
        is not distinct from 'true'::jsonb
      and
      payload -> 'rosterOwnershipVerified'
        is not distinct from 'true'::jsonb
      and
      payload -> 'lineupSettingsVerified'
        is not distinct from 'true'::jsonb
      and
      payload -> 'waiverPoolVerified'
        is not distinct from 'true'::jsonb
    )
);

create index if not exists
  blti_unified_snapshots_latest_idx
on public.blti_unified_snapshots (
  season,
  league_key,
  calculated_at desc
);

alter table public.blti_unified_snapshots
  enable row level security;

revoke all
on public.blti_unified_snapshots
from public, anon, authenticated;

grant select, insert
on public.blti_unified_snapshots
to service_role;
