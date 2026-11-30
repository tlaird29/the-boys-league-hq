begin;

do $$
declare
  v_archive uuid;

  v_second_archive uuid;

  v_table text;

  v_role text;

  v_privilege text;

  v_tables text[] := array[
    'season_archives',
    'season_archive_managers',
    'season_archive_weeks',
    'season_archive_weekly_trophies',
    'season_archive_awards',
    'season_archive_award_recipients',
    'season_archive_superlatives',
    'season_archive_events'
  ];
begin

  -- Verify table security.

  foreach v_table in array v_tables
  loop

    if not exists (
      select 1
      from pg_class c
      join pg_namespace n
        on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = v_table
        and c.relrowsecurity = true
    ) then
      raise exception
        'RLS not enabled: %', v_table;
    end if;

    if exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = v_table
    ) then
      raise exception
        'Unexpected access policy: %', v_table;
    end if;

    foreach v_role in array array[
      'anon',
      'authenticated',
      'service_role'
    ]
    loop

      foreach v_privilege in array array[
        'SELECT',
        'INSERT',
        'UPDATE',
        'DELETE',
        'TRUNCATE',
        'REFERENCES',
        'TRIGGER'
      ]
      loop

        if has_table_privilege(
          v_role,
          'public.' || v_table,
          v_privilege
        ) then
          raise exception
            'Unexpected privilege: % % %',
            v_role,
            v_table,
            v_privilege;
        end if;

      end loop;

    end loop;

  end loop;

  raise notice
    'PASS: All eight archive tables protected';


  -- Create a fictional completed season.

  insert into public.season_archives (
    season_year,
    revision,
    schema_version,
    source_fingerprint,
    season_complete,
    historical_coverage_verified,
    standings_verified,
    source_access_authorized,
    retention_authorized,
    authorization_evidence,
    start_week,
    regular_season_end_week,
    championship_week,
    participant_count,
    regular_season_matchups,
    playoff_matchups,
    total_matchups
  )
  values (
    2026,
    1,
    '1.0.0',
    repeat('a', 64),
    true,
    true,
    true,
    true,
    true,
    'Fictional database test authorization',
    1,
    14,
    17,
    10,
    70,
    7,
    77
  )
  returning id into v_archive;

  raise notice
    'PASS: Valid completed season accepted';


  -- Reject duplicate archive revisions.

  begin

    insert into public.season_archives (
      season_year,
      revision,
      schema_version,
      source_fingerprint,
      season_complete,
      historical_coverage_verified,
      standings_verified,
      source_access_authorized,
      retention_authorized,
      authorization_evidence,
      start_week,
      regular_season_end_week,
      championship_week,
      participant_count,
      regular_season_matchups,
      playoff_matchups,
      total_matchups
    )
    select
      season_year,
      revision,
      schema_version,
      repeat('b', 64),
      season_complete,
      historical_coverage_verified,
      standings_verified,
      source_access_authorized,
      retention_authorized,
      authorization_evidence,
      start_week,
      regular_season_end_week,
      championship_week,
      participant_count,
      regular_season_matchups,
      playoff_matchups,
      total_matchups
    from public.season_archives
    where id = v_archive;

    raise exception
      'Duplicate revision unexpectedly accepted';

  exception
    when unique_violation then
      raise notice
        'PASS: Duplicate revision rejected';
  end;


  -- Reject duplicate source fingerprints.

  begin

    insert into public.season_archives (
      season_year,
      revision,
      schema_version,
      source_fingerprint,
      season_complete,
      historical_coverage_verified,
      standings_verified,
      source_access_authorized,
      retention_authorized,
      authorization_evidence,
      start_week,
      regular_season_end_week,
      championship_week,
      participant_count,
      regular_season_matchups,
      playoff_matchups,
      total_matchups
    )
    select
      season_year,
      2,
      schema_version,
      source_fingerprint,
      season_complete,
      historical_coverage_verified,
      standings_verified,
      source_access_authorized,
      retention_authorized,
      authorization_evidence,
      start_week,
      regular_season_end_week,
      championship_week,
      participant_count,
      regular_season_matchups,
      playoff_matchups,
      total_matchups
    from public.season_archives
    where id = v_archive;

    raise exception
      'Duplicate source unexpectedly accepted';

  exception
    when unique_violation then
      raise notice
        'PASS: Duplicate source rejected';
  end;


  -- Reject incomplete and unauthorized archives.

  begin
    update public.season_archives
    set season_complete = false
    where id = v_archive;

    raise exception
      'Incomplete season unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Incomplete season rejected';
  end;

  begin
    update public.season_archives
    set historical_coverage_verified = false
    where id = v_archive;

    raise exception
      'Unverified coverage unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Unverified coverage rejected';
  end;

  begin
    update public.season_archives
    set retention_authorized = false
    where id = v_archive;

    raise exception
      'Unauthorized retention unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Unauthorized retention rejected';
  end;

  begin
    update public.season_archives
    set source_access_authorized = false
    where id = v_archive;

    raise exception
      'Unauthorized source unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Unauthorized source rejected';
  end;

  begin
    update public.season_archives
    set total_matchups = 76
    where id = v_archive;

    raise exception
      'Invalid matchup totals unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Invalid matchup totals rejected';
  end;

  begin
    update public.season_archives
    set status = 'published'
    where id = v_archive;

    raise exception
      'Unapproved publication unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Unapproved publication rejected';
  end;


  -- Store fictional historical manager identities.

  insert into public.season_archive_managers (
    archive_id,
    manager_key,
    manager_name,
    team_name,
    final_rank,
    championship_winner,
    playoff_participant,
    regular_season_statistics,
    playoff_statistics,
    combined_statistics,
    regular_season_goat_trophies,
    regular_season_bum_trophies,
    playoff_goat_trophies,
    playoff_bum_trophies
  )
  select
    v_archive,
    'fixture-manager-' || n,
    'Fictional Manager ' || n,
    'Fictional Team ' || n,
    n,
    n = 1,
    n <= 8,
    '{}'::jsonb,
    '{}'::jsonb,
    '{}'::jsonb,
    case when n in (1, 2) then 7 else 0 end,
    case when n = 10 then 14 else 0 end,
    0,
    0
  from generate_series(1, 10) as g(n);

  raise notice
    'PASS: Ten historical manager records stored';


  -- Weekly trophy storage.

  insert into public.season_archive_weeks (
    archive_id,
    week,
    is_playoffs,
    team_count,
    highest_score,
    lowest_score
  )
  values (
    v_archive,
    1,
    false,
    10,
    150,
    75
  );

  insert into public.season_archive_weekly_trophies (
    archive_id,
    week,
    trophy_type,
    manager_key,
    team_name,
    score
  )
  values
    (
      v_archive,
      1,
      'goat',
      'fixture-manager-1',
      'Fictional Team 1',
      150
    ),
    (
      v_archive,
      1,
      'goat',
      'fixture-manager-2',
      'Fictional Team 2',
      150
    ),
    (
      v_archive,
      1,
      'bum',
      'fixture-manager-10',
      'Fictional Team 10',
      75
    );

  if (
    select count(*)
    from public.season_archive_weekly_trophies
    where archive_id = v_archive
      and trophy_type = 'goat'
  ) <> 2 then
    raise exception
      'Shared weekly trophy storage failed';
  end if;

  raise notice
    'PASS: Shared weekly GOAT trophies preserved';

  begin

    insert into public.season_archive_weekly_trophies (
      archive_id,
      week,
      trophy_type,
      manager_key,
      team_name,
      score
    )
    values (
      v_archive,
      1,
      'goat',
      'unknown-manager',
      'Unknown Team',
      150
    );

    raise exception
      'Unknown manager unexpectedly accepted';

  exception
    when foreign_key_violation then
      raise notice
        'PASS: Unknown trophy recipient rejected';
  end;


  -- Store automatic annual awards.

  insert into public.season_archive_awards (
    archive_id,
    award_key,
    award_name,
    award_group,
    selection_method,
    status,
    explanation
  )
  values
    (
      v_archive,
      'goat-of-year',
      'GOAT of the Year',
      'honors',
      'automatic',
      'calculated',
      'Most regular-season GOAT trophies.'
    ),
    (
      v_archive,
      'bum-of-year',
      'BUM of the Year',
      'shame',
      'automatic',
      'calculated',
      'Most regular-season BUM trophies.'
    );

  insert into public.season_archive_award_recipients (
    archive_id,
    award_key,
    recipient_key,
    manager_key,
    team_name,
    award_value,
    award_unit,
    evidence
  )
  values
    (
      v_archive,
      'goat-of-year',
      'goat-recipient-1',
      'fixture-manager-1',
      'Fictional Team 1',
      7,
      'trophies',
      'Seven fictional regular-season trophies.'
    ),
    (
      v_archive,
      'goat-of-year',
      'goat-recipient-2',
      'fixture-manager-2',
      'Fictional Team 2',
      7,
      'trophies',
      'Seven fictional regular-season trophies.'
    ),
    (
      v_archive,
      'bum-of-year',
      'bum-recipient-10',
      'fixture-manager-10',
      'Fictional Team 10',
      14,
      'trophies',
      'Fourteen fictional regular-season trophies.'
    );

  if (
    select count(*)
    from public.season_archive_award_recipients
    where archive_id = v_archive
      and award_key = 'goat-of-year'
  ) <> 2 then
    raise exception
      'Shared annual award storage failed';
  end if;

  raise notice
    'PASS: Shared annual award recipients preserved';

  begin

    update public.season_archive_awards
    set
      selection_method = 'review',
      status = 'approved'
    where archive_id = v_archive
      and award_key = 'bum-of-year';

    raise exception
      'Subjective BUM award unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Automatic BUM award protected';
  end;

  begin

    update public.season_archive_award_recipients
    set player_name = 'Fictional NFL Player'
    where archive_id = v_archive
      and award_key = 'goat-of-year';

    raise exception
      'Individual player trophy unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: GOAT remains a team award';
  end;

  begin

    update public.season_archive_award_recipients
    set award_value = 7.5
    where archive_id = v_archive
      and award_key = 'goat-of-year';

    raise exception
      'Fractional trophy count unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Fractional trophy counts rejected';
  end;


  -- Statistical superlative storage.

  insert into public.season_archive_superlatives (
    archive_id,
    category,
    superlative_key,
    superlative_name,
    description,
    unit,
    scope,
    status,
    winners
  )
  values (
    v_archive,
    'manager',
    'best-scoring-average',
    'Best Scoring Average',
    'Highest regular-season scoring average.',
    'points per game',
    'regular-season',
    'calculated',
    jsonb_build_array(
      jsonb_build_object(
        'managerId', 'fixture-manager-1',
        'value', 150
      )
    )
  );

  begin

    update public.season_archive_superlatives
    set winners = '[]'::jsonb
    where archive_id = v_archive;

    raise exception
      'Empty calculated winners unexpectedly accepted';

  exception
    when check_violation then
      raise notice
        'PASS: Calculated superlative requires winners';
  end;


  -- Archive audit event.

  insert into public.season_archive_events (
    archive_id,
    event_type,
    actor_reference,
    details
  )
  values (
    v_archive,
    'created',
    'fictional-test-actor',
    '{"fixture": true}'::jsonb
  );

  raise notice
    'PASS: Archive audit event recorded';


  -- Verify historical parent deletion protection.

  begin

    delete from public.season_archives
    where id = v_archive;

    raise exception
      'Referenced archive deletion unexpectedly accepted';

  exception
    when foreign_key_violation then
      raise notice
        'PASS: Referenced archive deletion restricted';
  end;


  -- Verify revision uniqueness for publication.
  -- These are privileged schema fixtures, not a
  -- production publication procedure.

  update public.season_archives
  set
    status = 'published',
    player_coverage_verified = true,
    commissioner_approved = true,
    verified_at = now(),
    published_at = now()
  where id = v_archive;

  insert into public.season_archives (
    season_year,
    revision,
    schema_version,
    source_fingerprint,
    season_complete,
    historical_coverage_verified,
    standings_verified,
    player_coverage_verified,
    source_access_authorized,
    retention_authorized,
    authorization_evidence,
    commissioner_approved,
    start_week,
    regular_season_end_week,
    championship_week,
    participant_count,
    regular_season_matchups,
    playoff_matchups,
    total_matchups
  )
  select
    season_year,
    2,
    schema_version,
    repeat('c', 64),
    season_complete,
    historical_coverage_verified,
    standings_verified,
    true,
    source_access_authorized,
    retention_authorized,
    authorization_evidence,
    true,
    start_week,
    regular_season_end_week,
    championship_week,
    participant_count,
    regular_season_matchups,
    playoff_matchups,
    total_matchups
  from public.season_archives
  where id = v_archive
  returning id into v_second_archive;

  begin

    update public.season_archives
    set
      status = 'published',
      verified_at = now(),
      published_at = now()
    where id = v_second_archive;

    raise exception
      'Multiple published revisions unexpectedly accepted';

  exception
    when unique_violation then
      raise notice
        'PASS: Only one published revision per season';
  end;

  update public.season_archives
  set
    status = 'superseded',
    superseded_at = now()
  where id = v_archive;

  update public.season_archives
  set
    status = 'published',
    verified_at = now(),
    published_at = now()
  where id = v_second_archive;

  if (
    select count(*)
    from public.season_archives
    where season_year = 2026
  ) <> 2 then
    raise exception
      'Historical revision preservation failed';
  end if;

  raise notice
    'PASS: Previous archive revision preserved';

  raise notice
    'SUCCESS: Season archive database tests passed';

end;
$$;

rollback;