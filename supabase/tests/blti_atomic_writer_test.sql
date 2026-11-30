begin;

create temporary table blti_test_bundle (
  bundle jsonb not null
);

insert into blti_test_bundle(bundle)
select jsonb_build_object(
  'run',
  jsonb_build_object(
    'run_key', repeat('a', 64),
    'formula_version', '1.0-experimental',
    'season', 2026,
    'through_week', 12,
    'calculated_at', now() - interval '1 hour',
    'market_retrieved_at', now() - interval '2 hours',
    'completed_at', now(),
    'total_market_players', 60,
    'valued_players', 60,
    'unresolved_players', 0,
    'identity_match_rate', 100,
    'market_quality_passed', true,
    'source_access_authorized', true,
    'retention_authorized', true,
    'authorization_evidence', 'Fictional CI test only',
    'historical_calibration_verified', false,
    'official_rulings_enabled', false,
    'status', 'complete',
    'weights', jsonb_build_object(
      'market', 0.40,
      'recentProduction', 0.25,
      'seasonProduction', 0.15,
      'positionalScarcity', 0.10,
      'workload', 0.05,
      'consistency', 0.05
    ),
    'replacement_baselines', jsonb_build_object(
      'QB', 15,
      'RB', 10,
      'WR', 10,
      'TE', 8
    )
  ),

  'players',
  (
    select jsonb_agg(
      jsonb_build_object(
        'nflverse_player_id', 'fictional-nfl-' || n,
        'player_name', 'Fictional Player ' || n,
        'position',
          (array['QB','RB','WR','TE'])[1 + n % 4],
        'last_recorded_team', 'PHI',
        'identity_verified', false,
        'source_access_authorized', true,
        'retention_authorized', true
      )
      order by n
    )
    from generate_series(1,60) as n
  ),

  'identifiers',
  (
    select jsonb_agg(
      jsonb_build_object(
        'nflversePlayerId', 'fictional-nfl-' || n,
        'provider', 'fantasycalc',
        'provider_player_id', 'fictional-market-' || n,
        'identity_confidence', 95,
        'identity_verified', false,
        'source_access_authorized', true,
        'retention_authorized', true
      )
      order by n
    )
    from generate_series(1,60) as n
  ),

  'snapshots',
  (
    select jsonb_agg(
      jsonb_build_object(
        'nflversePlayerId', 'fictional-nfl-' || n,
        'experimental_value', 50,
        'official_value', null,
        'market_score', 50,
        'recent_production_score', 50,
        'season_production_score', 50,
        'positional_scarcity_score', 50,
        'workload_score', 50,
        'consistency_score', 50,
        'identity_confidence', 95,
        'recorded_games', 10,
        'issues', '[]'::jsonb,
        'ready_for_official_valuation', false
      )
      order by n
    )
    from generate_series(1,60) as n
  )
);

do $$
declare
  v_bundle jsonb;
  v_result jsonb;
  v_bad jsonb;
  v_rejected boolean;
  v_role text;
begin
  select bundle
  into v_bundle
  from blti_test_bundle;

  -- Successful transaction.

  v_result :=
    public.blti_write_valuation_bundle(v_bundle);

  if v_result->>'status' <> 'written'
    or (v_result->>'snapshotCount')::integer <> 60
  then
    raise exception 'Initial transaction failed';
  end if;

  if (
    select count(*)
    from public.blti_valuation_runs
    where status = 'complete'
  ) <> 1
  then
    raise exception 'Completed run missing';
  end if;

  if (
    select count(*)
    from public.blti_valuation_snapshots
  ) <> 60
  then
    raise exception 'Snapshot count incorrect';
  end if;

  raise notice 'PASS: Complete PostgreSQL transaction';

  -- Duplicate protection.

  v_result :=
    public.blti_write_valuation_bundle(v_bundle);

  if v_result->>'status' <> 'duplicate'
  then
    raise exception 'Duplicate was not recognized';
  end if;

  if (
    select count(*)
    from public.blti_valuation_snapshots
  ) <> 60
  then
    raise exception 'Duplicate snapshots created';
  end if;

  raise notice 'PASS: Duplicate run protection';

  -- Authorization protection.

  v_bad := jsonb_set(
    v_bundle,
    '{run,source_access_authorized}',
    'false'::jsonb
  );

  v_rejected := false;

  begin
    perform public.blti_write_valuation_bundle(v_bad);
  exception when others then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Unauthorized bundle accepted';
  end if;

  raise notice 'PASS: Authorization protection';

  -- Missing retention permission.

  v_bad := jsonb_set(
    v_bundle,
    '{run,retention_authorized}',
    'false'::jsonb
  );

  v_rejected := false;

  begin
    perform public.blti_write_valuation_bundle(v_bad);
  exception when others then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Unauthorized retention accepted';
  end if;

  raise notice 'PASS: Retention protection';

  -- Stale market data.

  v_bad := jsonb_set(
    v_bundle,
    '{run,market_retrieved_at}',
    to_jsonb(now() - interval '49 hours')
  );

  v_rejected := false;

  begin
    perform public.blti_write_valuation_bundle(v_bad);
  exception when others then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Stale data accepted';
  end if;

  raise notice 'PASS: Freshness protection';

  -- Incorrect snapshot count.

  v_bad := jsonb_set(
    v_bundle,
    '{run,valued_players}',
    '59'::jsonb
  );

  v_rejected := false;

  begin
    perform public.blti_write_valuation_bundle(v_bad);
  exception when others then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Incorrect counts accepted';
  end if;

  raise notice 'PASS: Snapshot count protection';

  -- Failure after transaction processing begins.

  v_bad := jsonb_set(
    v_bundle,
    '{run,run_key}',
    to_jsonb(repeat('b',64))
  );

  v_bad := jsonb_set(
    v_bad,
    '{snapshots,59,experimental_value}',
    '99'::jsonb
  );

  v_rejected := false;

  begin
    perform public.blti_write_valuation_bundle(v_bad);
  exception when others then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Incorrect formula accepted';
  end if;

  if exists (
    select 1
    from public.blti_valuation_runs
    where run_key = repeat('b',64)
  )
  then
    raise exception 'Failed run was not rolled back';
  end if;

  if (
    select count(*)
    from public.blti_valuation_snapshots
  ) <> 60
  then
    raise exception 'Partial snapshots were retained';
  end if;

  raise notice 'PASS: Formula validation and transaction rollback';

  -- Official valuation protection.

  v_bad := jsonb_set(
    v_bundle,
    '{run,run_key}',
    to_jsonb(repeat('c',64))
  );

  v_bad := jsonb_set(
    v_bad,
    '{snapshots,0,official_value}',
    '50'::jsonb
  );

  v_rejected := false;

  begin
    perform public.blti_write_valuation_bundle(v_bad);
  exception when others then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Official valuation accepted';
  end if;

  raise notice 'PASS: Official valuation protection';

  -- Conflicting external player identifier.

  v_bad := jsonb_set(
    v_bundle,
    '{run,run_key}',
    to_jsonb(repeat('d',64))
  );

  v_bad := jsonb_set(
    v_bad,
    '{identifiers,0,provider_player_id}',
    '"fictional-market-2"'::jsonb
  );

  v_rejected := false;

  begin
    perform public.blti_write_valuation_bundle(v_bad);
  exception when others then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Conflicting identifier accepted';
  end if;

  raise notice 'PASS: Provider identity protection';

  -- Recovery after failure.

  v_bad := jsonb_set(
    v_bundle,
    '{run,run_key}',
    to_jsonb(repeat('b',64))
  );

  v_result :=
    public.blti_write_valuation_bundle(v_bad);

  if v_result->>'status' <> 'written'
  then
    raise exception 'Transaction recovery failed';
  end if;

  if (
    select count(*)
    from public.blti_valuation_runs
    where status = 'complete'
  ) <> 2
  then
    raise exception 'Historical run preservation failed';
  end if;

  if (
    select count(*)
    from public.blti_valuation_snapshots
  ) <> 120
  then
    raise exception 'Historical snapshots missing';
  end if;

  raise notice 'PASS: Recovery and historical preservation';

  -- Player identities remain unique.

  if (
    select count(*)
    from public.blti_players
  ) <> 60
  then
    raise exception 'Duplicate player identities created';
  end if;

  if (
    select count(*)
    from public.blti_player_identifiers
  ) <> 60
  then
    raise exception 'Duplicate provider identities created';
  end if;

  raise notice 'PASS: Player identity uniqueness';

  -- Production application roles cannot execute.

  foreach v_role in array
    array['anon','authenticated','service_role']
  loop
    if has_function_privilege(
      v_role,
      'public.blti_write_valuation_bundle(jsonb)',
      'EXECUTE'
    )
    then
      raise exception
        'Unauthorized function access: %',
        v_role;
    end if;
  end loop;

  raise notice 'PASS: Restricted function permissions';

  if exists (
    select 1
    from public.blti_valuation_snapshots
    where official_value is not null
      or ready_for_official_valuation
  )
  then
    raise exception 'Official valuation protection failed';
  end if;

  raise notice 'PASS: Experimental snapshots only';

  raise notice 'SUCCESS: All PostgreSQL transaction tests passed';
end;
$$;

-- Remove every fictional test record.

rollback;

do $$
begin
  if exists (
    select 1
    from public.blti_valuation_runs
  )
  or exists (
    select 1
    from public.blti_valuation_snapshots
  )
  or exists (
    select 1
    from public.blti_players
  )
  or exists (
    select 1
    from public.blti_player_identifiers
  )
  then
    raise exception 'Test records remain after rollback';
  end if;

  raise notice 'PASS: Test database cleanup verified';
end;
$$;