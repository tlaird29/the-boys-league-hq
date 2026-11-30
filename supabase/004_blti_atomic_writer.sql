begin;

create or replace function public.blti_write_valuation_bundle(
  p_bundle jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_run public.blti_valuation_runs%rowtype;
  v_player public.blti_players%rowtype;
  v_identifier public.blti_player_identifiers%rowtype;
  v_snapshot public.blti_valuation_snapshots%rowtype;

  v_item jsonb;
  v_run_id uuid;
  v_player_id uuid;
  v_existing_count integer;
  v_expected_count integer;
  v_written_count integer := 0;
  v_existing_status text;
begin
  if p_bundle is null
    or jsonb_typeof(p_bundle) is distinct from 'object'
  then
    raise exception 'Invalid valuation bundle';
  end if;

  if jsonb_typeof(p_bundle->'run')
       is distinct from 'object'
    or jsonb_typeof(p_bundle->'players')
       is distinct from 'array'
    or jsonb_typeof(p_bundle->'identifiers')
       is distinct from 'array'
    or jsonb_typeof(p_bundle->'snapshots')
       is distinct from 'array'
  then
    raise exception 'Incomplete valuation bundle';
  end if;

  v_run := jsonb_populate_record(
    null::public.blti_valuation_runs,
    p_bundle->'run'
  );

  if v_run.run_key is null
    or v_run.run_key !~ '^[a-f0-9]{64}$'
  then
    raise exception 'Invalid valuation run key';
  end if;

  if v_run.formula_version
       is distinct from '1.0-experimental'
  then
    raise exception 'Unsupported formula version';
  end if;

  if v_run.source_access_authorized
       is distinct from true
    or v_run.retention_authorized
       is distinct from true
    or v_run.market_quality_passed
       is distinct from true
    or v_run.authorization_evidence is null
    or length(trim(v_run.authorization_evidence)) = 0
  then
    raise exception 'Valuation authorization missing';
  end if;

  if v_run.official_rulings_enabled
       is distinct from false
    or v_run.historical_calibration_verified
       is distinct from false
  then
    raise exception 'Official valuations are disabled';
  end if;

  if v_run.status is distinct from 'complete'
    or v_run.completed_at is null
    or v_run.calculated_at is null
    or v_run.market_retrieved_at is null
    or v_run.completed_at < v_run.calculated_at
    or v_run.market_retrieved_at > v_run.calculated_at
    or v_run.completed_at > now() + interval '5 minutes'
    or v_run.market_retrieved_at < now() - interval '48 hours'
  then
    raise exception 'Invalid or stale valuation timestamps';
  end if;

  if v_run.weights is distinct from
    '{
      "market": 0.40,
      "recentProduction": 0.25,
      "seasonProduction": 0.15,
      "positionalScarcity": 0.10,
      "workload": 0.05,
      "consistency": 0.05
    }'::jsonb
  then
    raise exception 'Invalid valuation formula weights';
  end if;

  v_expected_count :=
    jsonb_array_length(p_bundle->'snapshots');

  if v_expected_count < 50
    or v_run.valued_players
       is distinct from v_expected_count
    or jsonb_array_length(p_bundle->'players')
       <> v_expected_count
    or jsonb_array_length(p_bundle->'identifiers')
       <> v_expected_count
  then
    raise exception 'Inconsistent valuation record counts';
  end if;

  if (
    select count(distinct item->>'nflverse_player_id')
    from jsonb_array_elements(
      p_bundle->'players'
    ) as items(item)
  ) <> v_expected_count
  then
    raise exception 'Duplicate or missing player identities';
  end if;

  if (
    select count(distinct item->>'nflversePlayerId')
    from jsonb_array_elements(
      p_bundle->'identifiers'
    ) as items(item)
  ) <> v_expected_count
  then
    raise exception 'Duplicate or missing provider identities';
  end if;

  if (
    select count(distinct item->>'nflversePlayerId')
    from jsonb_array_elements(
      p_bundle->'snapshots'
    ) as items(item)
  ) <> v_expected_count
  then
    raise exception 'Duplicate or missing snapshot identities';
  end if;

  -- Serialize transactions for the same valuation run.
  perform pg_advisory_xact_lock(
    hashtextextended(
      'blti-run:' || v_run.run_key,
      0
    )
  );

  select id, status
  into v_run_id, v_existing_status
  from public.blti_valuation_runs
  where run_key = v_run.run_key;

  if found then
    select count(*)
    into v_existing_count
    from public.blti_valuation_snapshots
    where run_id = v_run_id;

    if v_existing_status <> 'complete'
      or v_existing_count <> v_expected_count
    then
      raise exception 'Existing valuation run is inconsistent';
    end if;

    return jsonb_build_object(
      'status', 'duplicate',
      'runKey', v_run.run_key,
      'snapshotCount', v_existing_count,
      'officialRulingsEnabled', false
    );
  end if;

  insert into public.blti_valuation_runs (
    run_key,
    formula_version,
    season,
    through_week,
    calculated_at,
    market_retrieved_at,
    total_market_players,
    valued_players,
    unresolved_players,
    identity_match_rate,
    market_quality_passed,
    source_access_authorized,
    retention_authorized,
    authorization_evidence,
    historical_calibration_verified,
    official_rulings_enabled,
    weights,
    replacement_baselines,
    status
  )
  values (
    v_run.run_key,
    v_run.formula_version,
    v_run.season,
    v_run.through_week,
    v_run.calculated_at,
    v_run.market_retrieved_at,
    v_run.total_market_players,
    v_run.valued_players,
    v_run.unresolved_players,
    v_run.identity_match_rate,
    true,
    true,
    true,
    v_run.authorization_evidence,
    false,
    false,
    v_run.weights,
    v_run.replacement_baselines,
    'pending'
  )
  returning id into v_run_id;

  -- Store standardized player identities.
  for v_item in
    select item
    from jsonb_array_elements(
      p_bundle->'players'
    ) as items(item)
    order by item->>'nflverse_player_id'
  loop
    v_player := jsonb_populate_record(
      null::public.blti_players,
      v_item
    );

    if v_player.source_access_authorized
         is distinct from true
      or v_player.retention_authorized
         is distinct from true
      or v_player.identity_verified
         is distinct from false
    then
      raise exception 'Invalid player authorization';
    end if;

    insert into public.blti_players (
      nflverse_player_id,
      player_name,
      position,
      last_recorded_team,
      identity_verified,
      source_access_authorized,
      retention_authorized
    )
    values (
      v_player.nflverse_player_id,
      v_player.player_name,
      v_player.position,
      v_player.last_recorded_team,
      false,
      true,
      true
    )
    on conflict (nflverse_player_id)
    do nothing;

    select id
    into v_player_id
    from public.blti_players
    where nflverse_player_id =
      v_player.nflverse_player_id
      and position = v_player.position
      and source_access_authorized
      and retention_authorized;

    if not found then
      raise exception 'Conflicting player identity';
    end if;
  end loop;

  -- Store provider identifiers without silently
  -- reassigning an existing identifier.
  for v_item in
    select item
    from jsonb_array_elements(
      p_bundle->'identifiers'
    ) as items(item)
    order by item->>'nflversePlayerId'
  loop
    v_identifier := jsonb_populate_record(
      null::public.blti_player_identifiers,
      v_item
    );

    if v_identifier.provider
         is distinct from 'fantasycalc'
      or v_identifier.identity_confidence is null
      or v_identifier.identity_confidence < 95
      or v_identifier.identity_verified
         is distinct from false
      or v_identifier.source_access_authorized
         is distinct from true
      or v_identifier.retention_authorized
         is distinct from true
    then
      raise exception 'Invalid provider identity';
    end if;

    if not exists (
      select 1
      from jsonb_array_elements(
        p_bundle->'players'
      ) as items(item)
      where item->>'nflverse_player_id' =
        v_item->>'nflversePlayerId'
    )
    then
      raise exception 'Provider identity missing from bundle';
    end if;

    select id
    into v_player_id
    from public.blti_players
    where nflverse_player_id =
      v_item->>'nflversePlayerId';

    if not found then
      raise exception 'Provider player reference missing';
    end if;

    insert into public.blti_player_identifiers (
      player_id,
      provider,
      provider_player_id,
      identity_confidence,
      identity_verified,
      source_access_authorized,
      retention_authorized
    )
    values (
      v_player_id,
      v_identifier.provider,
      v_identifier.provider_player_id,
      v_identifier.identity_confidence,
      false,
      true,
      true
    )
    on conflict (
      provider,
      provider_player_id
    )
    do nothing;

    if not exists (
      select 1
      from public.blti_player_identifiers
      where player_id = v_player_id
        and provider = v_identifier.provider
        and provider_player_id =
          v_identifier.provider_player_id
        and source_access_authorized
        and retention_authorized
    )
    then
      raise exception 'Conflicting provider player identity';
    end if;
  end loop;

  -- Store valuation snapshots.
  for v_item in
    select item
    from jsonb_array_elements(
      p_bundle->'snapshots'
    ) as items(item)
    order by item->>'nflversePlayerId'
  loop
    v_snapshot := jsonb_populate_record(
      null::public.blti_valuation_snapshots,
      v_item
    );

    if v_snapshot.official_value is not null
      or v_snapshot.ready_for_official_valuation
         is distinct from false
    then
      raise exception 'Official snapshot values are prohibited';
    end if;

    if not exists (
      select 1
      from jsonb_array_elements(
        p_bundle->'players'
      ) as items(item)
      where item->>'nflverse_player_id' =
        v_item->>'nflversePlayerId'
    )
    then
      raise exception 'Snapshot player missing from bundle';
    end if;

    if v_snapshot.experimental_value is distinct from
      round(
        v_snapshot.market_score * 0.40
        + v_snapshot.recent_production_score * 0.25
        + v_snapshot.season_production_score * 0.15
        + v_snapshot.positional_scarcity_score * 0.10
        + v_snapshot.workload_score * 0.05
        + v_snapshot.consistency_score * 0.05,
        2
      )
    then
      raise exception 'Snapshot formula mismatch';
    end if;

    select id
    into v_player_id
    from public.blti_players
    where nflverse_player_id =
      v_item->>'nflversePlayerId';

    if not found then
      raise exception 'Snapshot player reference missing';
    end if;

    insert into public.blti_valuation_snapshots (
      run_id,
      player_id,
      experimental_value,
      official_value,
      market_score,
      recent_production_score,
      season_production_score,
      positional_scarcity_score,
      workload_score,
      consistency_score,
      identity_confidence,
      recorded_games,
      issues,
      ready_for_official_valuation
    )
    values (
      v_run_id,
      v_player_id,
      v_snapshot.experimental_value,
      null,
      v_snapshot.market_score,
      v_snapshot.recent_production_score,
      v_snapshot.season_production_score,
      v_snapshot.positional_scarcity_score,
      v_snapshot.workload_score,
      v_snapshot.consistency_score,
      v_snapshot.identity_confidence,
      v_snapshot.recorded_games,
      v_snapshot.issues,
      false
    );

    v_written_count := v_written_count + 1;
  end loop;

  if v_written_count <> v_expected_count then
    raise exception 'Incomplete snapshot transaction';
  end if;

  update public.blti_valuation_runs
  set
    status = 'complete',
    completed_at = v_run.completed_at
  where id = v_run_id;

  return jsonb_build_object(
    'status', 'written',
    'runKey', v_run.run_key,
    'snapshotCount', v_written_count,
    'officialRulingsEnabled', false
  );
end;
$$;

-- Keep the transaction function inaccessible
-- to application roles until production approval.

revoke all on function
  public.blti_write_valuation_bundle(jsonb)
from public, anon, authenticated, service_role;

commit;