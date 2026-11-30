begin;

-- =====================================================
-- BOYS LEAGUE TRADE INDEX
-- Permanent valuation storage infrastructure
-- Batch 13F.4.3A
-- =====================================================

-- -----------------------------------------------------
-- 1. Standardized player identities
-- -----------------------------------------------------

create table if not exists public.blti_players (
  id uuid primary key default gen_random_uuid(),

  nflverse_player_id text not null unique,

  player_name text not null,

  position text not null
    check (position in ('QB', 'RB', 'WR', 'TE')),

  last_recorded_team text,

  identity_verified boolean not null default false,

  identity_evidence text,

  source_access_authorized boolean not null default false,

  retention_authorized boolean not null default false,

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now(),

  constraint blti_players_valid_identity
    check (
      length(trim(nflverse_player_id)) > 0
      and length(trim(player_name)) > 0
    ),

  constraint blti_players_verified_evidence
    check (
      not identity_verified
      or (
        identity_evidence is not null
        and length(trim(identity_evidence)) > 0
      )
    ),

  constraint blti_players_authorized_storage
    check (
      source_access_authorized
      and retention_authorized
    )
);

-- -----------------------------------------------------
-- 2. External provider player identifiers
-- -----------------------------------------------------

create table if not exists public.blti_player_identifiers (
  id uuid primary key default gen_random_uuid(),

  player_id uuid not null
    references public.blti_players(id)
    on delete cascade,

  provider text not null
    check (
      provider in (
        'fantasycalc',
        'yahoo',
        'espn',
        'sleeper'
      )
    ),

  provider_player_id text not null,

  identity_confidence numeric(5,2) not null
    check (
      identity_confidence >= 0
      and identity_confidence <= 100
    ),

  identity_verified boolean not null default false,

  identity_evidence text,

  source_access_authorized boolean not null default false,

  retention_authorized boolean not null default false,

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now(),

  unique(provider, provider_player_id),

  unique(player_id, provider),

  constraint blti_identifiers_nonempty
    check (
      length(trim(provider_player_id)) > 0
    ),

  constraint blti_identifiers_verified_evidence
    check (
      not identity_verified
      or (
        identity_evidence is not null
        and length(trim(identity_evidence)) > 0
      )
    ),

  constraint blti_identifiers_authorized_storage
    check (
      source_access_authorized
      and retention_authorized
    )
);

-- -----------------------------------------------------
-- 3. Valuation calculation runs
-- -----------------------------------------------------

create table if not exists public.blti_valuation_runs (
  id uuid primary key default gen_random_uuid(),

  run_key text not null unique,

  formula_version text not null,

  season integer not null
    check (season between 2020 and 2100),

  through_week integer not null
    check (through_week between 1 and 18),

  calculated_at timestamptz not null,

  market_retrieved_at timestamptz not null,

  total_market_players integer not null
    check (total_market_players >= 0),

  valued_players integer not null
    check (valued_players >= 0),

  unresolved_players integer not null
    check (unresolved_players >= 0),

  identity_match_rate numeric(5,2) not null
    check (
      identity_match_rate >= 0
      and identity_match_rate <= 100
    ),

  market_quality_passed boolean not null default false,

  source_access_authorized boolean not null default false,

  retention_authorized boolean not null default false,

  authorization_evidence text not null,

  historical_calibration_verified boolean
    not null default false,

  official_rulings_enabled boolean
    not null default false,

  weights jsonb not null default '{}'::jsonb,

  replacement_baselines jsonb not null default '{}'::jsonb,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'complete',
        'failed'
      )
    ),

  created_at timestamptz not null default now(),

  completed_at timestamptz,

  constraint blti_runs_valid_counts
    check (
      valued_players + unresolved_players
      = total_market_players
    ),

  constraint blti_runs_valid_timestamps
    check (
      market_retrieved_at <= calculated_at
    ),

  constraint blti_runs_authorized_storage
    check (
      source_access_authorized
      and retention_authorized
      and market_quality_passed
      and length(trim(authorization_evidence)) > 0
    ),

  constraint blti_runs_experimental_only
    check (
      not historical_calibration_verified
      and not official_rulings_enabled
    ),

  constraint blti_runs_completed_timestamp
    check (
      status <> 'complete'
      or completed_at is not null
    ),

  constraint blti_runs_valid_week
    check (
      season <> 2020
      or through_week <= 17
    )
);

-- -----------------------------------------------------
-- 4. Permanent player valuation snapshots
-- -----------------------------------------------------

create table if not exists public.blti_valuation_snapshots (
  id uuid primary key default gen_random_uuid(),

  run_id uuid not null
    references public.blti_valuation_runs(id)
    on delete cascade,

  player_id uuid not null
    references public.blti_players(id)
    on delete restrict,

  experimental_value numeric(5,2) not null
    check (
      experimental_value >= 0
      and experimental_value <= 100
    ),

  official_value numeric(5,2),

  market_score numeric(5,2) not null
    check (
      market_score >= 0
      and market_score <= 100
    ),

  recent_production_score numeric(5,2) not null
    check (
      recent_production_score >= 0
      and recent_production_score <= 100
    ),

  season_production_score numeric(5,2) not null
    check (
      season_production_score >= 0
      and season_production_score <= 100
    ),

  positional_scarcity_score numeric(5,2) not null
    check (
      positional_scarcity_score >= 0
      and positional_scarcity_score <= 100
    ),

  workload_score numeric(5,2) not null
    check (
      workload_score >= 0
      and workload_score <= 100
    ),

  consistency_score numeric(5,2) not null
    check (
      consistency_score >= 0
      and consistency_score <= 100
    ),

  identity_confidence numeric(5,2) not null
    check (
      identity_confidence >= 95
      and identity_confidence <= 100
    ),

  recorded_games integer not null
    check (recorded_games >= 3),

  issues jsonb not null default '[]'::jsonb,

  ready_for_official_valuation boolean
    not null default false,

  created_at timestamptz not null default now(),

  unique(run_id, player_id),

  constraint blti_snapshots_experimental_only
    check (
      official_value is null
      and not ready_for_official_valuation
    ),

  constraint blti_snapshots_issues_array
    check (
      jsonb_typeof(issues) = 'array'
    )
);

-- -----------------------------------------------------
-- Performance indexes
-- -----------------------------------------------------

create index if not exists
  blti_players_position_idx
on public.blti_players(position);

create index if not exists
  blti_identifiers_player_idx
on public.blti_player_identifiers(player_id);

create index if not exists
  blti_runs_season_week_idx
on public.blti_valuation_runs(
  season,
  through_week
);

create index if not exists
  blti_runs_calculated_at_idx
on public.blti_valuation_runs(
  calculated_at desc
);

create index if not exists
  blti_runs_status_idx
on public.blti_valuation_runs(status);

create index if not exists
  blti_snapshots_player_idx
on public.blti_valuation_snapshots(player_id);

create index if not exists
  blti_snapshots_value_idx
on public.blti_valuation_snapshots(
  run_id,
  experimental_value desc
);

-- -----------------------------------------------------
-- Database security
-- -----------------------------------------------------

alter table public.blti_players
  enable row level security;

alter table public.blti_player_identifiers
  enable row level security;

alter table public.blti_valuation_runs
  enable row level security;

alter table public.blti_valuation_snapshots
  enable row level security;

revoke all on table
  public.blti_players,
  public.blti_player_identifiers,
  public.blti_valuation_runs,
  public.blti_valuation_snapshots
from public, anon, authenticated;

grant select, insert, update, delete on table
  public.blti_players,
  public.blti_player_identifiers,
  public.blti_valuation_runs,
  public.blti_valuation_snapshots
to service_role;

-- No public or authenticated client policies.
-- Server-side service-role access only.
-- No production valuation data inserted.
-- Official trade rulings remain disabled.

commit;