begin;

-- =====================================================
-- BOYS LEAGUE TRADE INDEX
-- Complete valuation dataset retrieval
-- Batch 13F.5C
-- =====================================================

create table if not exists public.blti_valuation_datasets (
  run_id uuid primary key
    references public.blti_valuation_runs(id)
    on delete cascade,

  dataset jsonb not null,

  created_at timestamptz not null default now(),

  constraint blti_dataset_object
    check (
      jsonb_typeof(dataset) = 'object'
    ),

  constraint blti_dataset_players_array
    check (
      jsonb_typeof(dataset->'players')
        is not distinct from 'array'
    ),

  constraint blti_dataset_authorized
    check (
      dataset->'sourceAccessAuthorized'
        is not distinct from 'true'::jsonb
      and dataset->'retentionAuthorized'
        is not distinct from 'true'::jsonb
    ),

  constraint blti_dataset_experimental_only
    check (
      dataset->'officialRulingsEnabled'
        is not distinct from 'false'::jsonb
      and dataset->'readyForOfficialValuation'
        is not distinct from 'false'::jsonb
      and dataset->'historicalCalibrationVerified'
        is not distinct from 'false'::jsonb
    )
);

alter table public.blti_valuation_datasets
  enable row level security;

revoke all on table
  public.blti_valuation_datasets
from public, anon, authenticated, service_role;

grant select on table
  public.blti_valuation_datasets
to service_role;

-- -----------------------------------------------------
-- Retrieve completed valuation datasets.
-- -----------------------------------------------------

create or replace function public.blti_read_valuation_datasets(
  p_season integer,
  p_expected_week integer,
  p_limit integer default 10
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb;
  v_maximum_week integer;
begin
  if p_season is null
    or p_season < 2020
    or p_season > 2100
  then
    raise exception 'Invalid valuation season';
  end if;

  v_maximum_week := (
    case
      when p_season = 2020 then 17
      else 18
    end
  );

  if p_expected_week is null
    or p_expected_week < 1
    or p_expected_week > v_maximum_week
  then
    raise exception 'Invalid expected statistical week';
  end if;

  if p_limit is null
    or p_limit < 1
    or p_limit > 25
  then
    raise exception 'Invalid valuation retrieval limit';
  end if;

  select coalesce(
    jsonb_agg(
      candidate.payload
      order by
        candidate.through_week desc,
        candidate.market_retrieved_at desc,
        candidate.calculated_at desc
    ),
    '[]'::jsonb
  )
  into v_result
  from (
    select
      r.through_week,
      r.market_retrieved_at,
      r.calculated_at,

      jsonb_build_object(
        'runId', r.id,
        'runKey', r.run_key,
        'status', r.status,
        'completedAt', r.completed_at,
        'authorizationEvidence',
          r.authorization_evidence,
        'snapshotCount', r.valued_players,
        'dataset', d.dataset
      ) as payload

    from public.blti_valuation_runs r

    join public.blti_valuation_datasets d
      on d.run_id = r.id

    where r.status = 'complete'
      and r.completed_at is not null
      and r.completed_at >= r.calculated_at
      and r.completed_at <= now()

      and r.season = p_season

      and r.through_week between
        greatest(1, p_expected_week - 1)
        and p_expected_week

      and r.formula_version = '1.0-experimental'

      and r.source_access_authorized
      and r.retention_authorized
      and r.market_quality_passed

      and not r.official_rulings_enabled
      and not r.historical_calibration_verified

      and r.market_retrieved_at >=
        now() - interval '168 hours'

      and r.market_retrieved_at <= r.calculated_at

      and length(trim(r.authorization_evidence)) > 0

      and r.valued_players >= 50

      and d.dataset->>'formulaVersion' =
        r.formula_version

      and d.dataset->'season' =
        to_jsonb(r.season)

      and d.dataset->'throughWeek' =
        to_jsonb(r.through_week)

      and d.dataset->'totalMarketPlayers' =
        to_jsonb(r.total_market_players)

      and d.dataset->'valuedPlayers' =
        to_jsonb(r.valued_players)

      and d.dataset->'unresolvedPlayers' =
        to_jsonb(r.unresolved_players)

      and d.dataset->'weights' = r.weights

      and d.dataset->'replacementBaselines' =
        r.replacement_baselines

      and jsonb_array_length(
        d.dataset->'players'
      ) = r.total_market_players

      and (
        select count(*)
        from public.blti_valuation_snapshots s
        where s.run_id = r.id
      ) = r.valued_players

      and not exists (
        select 1
        from public.blti_valuation_snapshots s
        where s.run_id = r.id
          and (
            s.official_value is not null
            or s.ready_for_official_valuation
          )
      )

    order by
      r.through_week desc,
      r.market_retrieved_at desc,
      r.calculated_at desc

    limit p_limit
  ) candidate;

  return v_result;
end;
$$;

-- -----------------------------------------------------
-- Retrieve historical experimental player valuations.
-- -----------------------------------------------------

create or replace function public.blti_read_player_history(
  p_nflverse_player_id text,
  p_season integer,
  p_limit integer default 25
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb;
begin
  if p_nflverse_player_id is null
    or length(trim(p_nflverse_player_id)) = 0
  then
    raise exception 'Invalid player identifier';
  end if;

  if p_season is null
    or p_season < 2020
    or p_season > 2100
  then
    raise exception 'Invalid historical season';
  end if;

  if p_limit is null
    or p_limit < 1
    or p_limit > 100
  then
    raise exception 'Invalid history retrieval limit';
  end if;

  select coalesce(
    jsonb_agg(
      history.payload
      order by history.calculated_at desc
    ),
    '[]'::jsonb
  )
  into v_result
  from (
    select
      r.calculated_at,

      jsonb_build_object(
        'runId', r.id,
        'runKey', r.run_key,
        'nflversePlayerId', p.nflverse_player_id,
        'playerName', p.player_name,
        'position', p.position,
        'season', r.season,
        'throughWeek', r.through_week,
        'calculatedAt', r.calculated_at,
        'marketRetrievedAt', r.market_retrieved_at,
        'experimentalValue', s.experimental_value,
        'identityConfidence', s.identity_confidence,
        'recordedGames', s.recorded_games,
        'officialValue', null,
        'historicalCalibrationVerified', false,
        'officialRulingsEnabled', false
      ) as payload

    from public.blti_valuation_snapshots s

    join public.blti_valuation_runs r
      on r.id = s.run_id

    join public.blti_players p
      on p.id = s.player_id

    where p.nflverse_player_id =
      trim(p_nflverse_player_id)

      and r.season = p_season
      and r.status = 'complete'
      and r.completed_at is not null
      and r.completed_at >= r.calculated_at
      and r.completed_at <= now()

      and r.source_access_authorized
      and r.retention_authorized
      and r.market_quality_passed

      and p.source_access_authorized
      and p.retention_authorized

      and not r.official_rulings_enabled
      and not r.historical_calibration_verified

      and s.official_value is null
      and not s.ready_for_official_valuation

      and (
        select count(*)
        from public.blti_valuation_snapshots check_s
        where check_s.run_id = r.id
      ) = r.valued_players

    order by r.calculated_at desc

    limit p_limit
  ) history;

  return v_result;
end;
$$;

-- Keep both readers inaccessible to application roles
-- until provider authorization and activation.

revoke all on function
  public.blti_read_valuation_datasets(
    integer,
    integer,
    integer
  )
from public, anon, authenticated, service_role;

revoke all on function
  public.blti_read_player_history(
    text,
    integer,
    integer
  )
from public, anon, authenticated, service_role;

commit;