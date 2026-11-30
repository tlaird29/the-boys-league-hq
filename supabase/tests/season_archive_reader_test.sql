begin;

do $$
declare
  v_role text;
  v_function text;
  v_result jsonb;
  v_list jsonb;
  v_archive jsonb;
  v_first_id uuid;
  v_second_id uuid;
  v_count integer;
  v_failed boolean;
  v_award record;
begin

  -- Verify both reader functions remain locked.

  foreach v_role in array array[
    'anon',
    'authenticated',
    'service_role'
  ]
  loop
    foreach v_function in array array[
      'public.season_archive_read(integer)',
      'public.season_archive_list()'
    ]
    loop
      if has_function_privilege(
        v_role,
        v_function,
        'EXECUTE'
      )
      then
        raise exception
          'Unexpected reader access: % %',
          v_role,
          v_function;
      end if;
    end loop;
  end loop;

  if exists (
    select 1
    from pg_proc p
    where p.oid in (
      'public.season_archive_read(integer)'::regprocedure,
      'public.season_archive_list()'::regprocedure
    )
    and (
      p.prosecdef = true
      or p.provolatile <> 's'
    )
  )
  then
    raise exception
      'Readers must be stable security invoker functions';
  end if;

  raise notice 'PASS: Reader permissions locked';

  -- Empty archive database.

  v_result :=
    public.season_archive_read(2026);

  if v_result ->> 'status' <> 'unavailable'
    or v_result -> 'archive'
      is distinct from 'null'::jsonb
  then
    raise exception 'Empty archive response incorrect';
  end if;

  v_list :=
    public.season_archive_list();

  if v_list <> '[]'::jsonb then
    raise exception 'Empty archive directory incorrect';
  end if;

  raise notice 'PASS: Empty archive handling';

  -- Invalid season handling.

  v_failed := false;

  begin
    perform public.season_archive_read(2019);
  exception
    when raise_exception then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Invalid season accepted';
  end if;

  v_failed := false;

  begin
    perform public.season_archive_read(null);
  exception
    when raise_exception then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Null season accepted';
  end if;

  raise notice 'PASS: Invalid seasons rejected';

  -- Create a fictional archive header.

  insert into public.season_archives (
    season_year,
    revision,
    schema_version,
    source_fingerprint,
    status,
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
    total_matchups,
    summary
  )
  values (
    2026,
    1,
    '1.0.0',
    repeat('a', 64),
    'draft',
    true,
    true,
    true,
    true,
    true,
    true,
    'PRIVATE_FIXTURE_AUTHORIZATION',
    false,
    1,
    14,
    17,
    10,
    70,
    7,
    77,
    jsonb_build_object(
      'privateMarker',
      'PRIVATE_FIXTURE_SUMMARY'
    )
  )
  returning id into v_first_id;

  v_result :=
    public.season_archive_read(2026);

  if v_result ->> 'status' <> 'unavailable'
  then
    raise exception 'Draft archive was exposed';
  end if;

  if public.season_archive_list()
    <> '[]'::jsonb
  then
    raise exception 'Draft listed publicly';
  end if;

  raise notice 'PASS: Draft archive hidden';

  -- Populate fictional manager statistics.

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
    v_first_id,
    'fixture-' || n,
    'Fictional Manager ' || n,
    'Fictional Team ' || n,
    n,
    n = 1,
    n <= 8,

    jsonb_build_object(
      'games', 14
    ),

    jsonb_build_object(
      'games',
      case
        when n <= 2 then 3
        when n <= 4 then 2
        when n <= 8 then 1
        else 0
      end
    ),

    jsonb_build_object(
      'games',
      14 +
      case
        when n <= 2 then 3
        when n <= 4 then 2
        when n <= 8 then 1
        else 0
      end
    ),

    case when n = 1 then 14 else 0 end,

    case when n = 10 then 14 else 0 end,

    case when n = 1 then 3 else 0 end,

    case when n = 2 then 3 else 0 end

  from generate_series(1, 10) as g(n);

  -- Populate weekly summaries.

  insert into public.season_archive_weeks (
    archive_id,
    week,
    is_playoffs,
    team_count,
    highest_score,
    lowest_score
  )
  select
    v_first_id,
    n,
    n > 14,

    case
      when n <= 14 then 10
      when n = 15 then 8
      when n = 16 then 4
      else 2
    end,

    150,
    80

  from generate_series(1, 17) as g(n);

  -- Populate weekly GOAT and BUM trophies.

  insert into public.season_archive_weekly_trophies (
    archive_id,
    week,
    trophy_type,
    manager_key,
    team_name,
    score
  )
  select
    v_first_id,
    n,
    k.kind,

    case
      when k.kind = 'goat'
        then 'fixture-1'
      when n <= 14
        then 'fixture-10'
      else 'fixture-2'
    end,

    case
      when k.kind = 'goat'
        then 'Fictional Team 1'
      when n <= 14
        then 'Fictional Team 10'
      else 'Fictional Team 2'
    end,

    case
      when k.kind = 'goat' then 150
      else 80
    end

  from generate_series(1, 17) as g(n)
  cross join (
    values ('goat'), ('bum')
  ) as k(kind);

  -- Populate fourteen annual awards.

  for v_award in
    select *
    from (
      values
        ('champion', 'honors', 'automatic'),
        ('manager-of-year', 'honors', 'review'),
        ('league-mvp', 'honors', 'review'),
        ('goat-of-year', 'honors', 'automatic'),
        ('highest-scoring-team', 'honors', 'automatic'),
        ('draft-steal', 'honors', 'review'),
        ('trade-of-year', 'honors', 'review'),
        ('performance-of-year', 'honors', 'automatic'),
        ('bum-of-year', 'shame', 'automatic'),
        ('collapse', 'shame', 'review'),
        ('draft-disaster', 'shame', 'review'),
        ('trade-robbery', 'shame', 'review'),
        ('worst-weekly-score', 'shame', 'automatic'),
        ('last-place', 'shame', 'automatic')
    ) as a(key, award_group, method)
  loop

    insert into public.season_archive_awards (
      archive_id,
      award_key,
      award_name,
      award_group,
      selection_method,
      status,
      explanation
    )
    values (
      v_first_id,
      v_award.key,
      v_award.key,
      v_award.award_group,
      v_award.method,

      case
        when v_award.method = 'automatic'
          then 'calculated'
        else 'approved'
      end,

      'PRIVATE_FIXTURE_EXPLANATION'
    );

    insert into public.season_archive_award_recipients (
      archive_id,
      award_key,
      recipient_key,
      manager_key,
      team_name,
      player_name,
      award_value,
      award_unit,
      week,
      evidence
    )
    values (
      v_first_id,
      v_award.key,
      v_award.key || '-recipient',

      case
        when v_award.award_group = 'shame'
          then 'fixture-10'
        else 'fixture-1'
      end,

      case
        when v_award.award_group = 'shame'
          then 'Fictional Team 10'
        else 'Fictional Team 1'
      end,

      case
        when v_award.key in (
          'league-mvp',
          'draft-steal',
          'draft-disaster'
        )
          then 'Fictional Player'
        else null
      end,

      case
        when v_award.key in (
          'goat-of-year',
          'bum-of-year'
        )
          then 14
        else null
      end,

      case
        when v_award.key in (
          'goat-of-year',
          'bum-of-year'
        )
          then 'trophies'
        else null
      end,

      null,
      'PRIVATE_FIXTURE_AWARD_EVIDENCE'
    );

  end loop;

  -- Populate statistical superlatives.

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
  select
    v_first_id,

    case
      when n <= 12 then 'manager'
      else 'player'
    end,

    'fixture-' || n,

    'Fictional Superlative ' || n,

    'Fictional regression fixture',

    'points',

    'combined',

    'calculated',

    jsonb_build_array(
      jsonb_build_object(
        'managerId', 'fixture-1',
        'managerName', 'Fictional Manager 1',
        'value', 150
      )
    )

  from generate_series(1, 22) as g(n);

  insert into public.season_archive_events (
    archive_id,
    event_type,
    actor_reference,
    details
  )
  values (
    v_first_id,
    'created',
    'PRIVATE_FIXTURE_ACTOR',
    jsonb_build_object(
      'marker',
      'PRIVATE_FIXTURE_AUDIT'
    )
  );

  -- Verified archives must remain hidden.

  update public.season_archives
  set
    status = 'verified',
    verified_at = now()
  where id = v_first_id;

  if public.season_archive_read(2026)
    ->> 'status' <> 'unavailable'
  then
    raise exception 'Verified archive exposed before publication';
  end if;

  if public.season_archive_list()
    <> '[]'::jsonb
  then
    raise exception 'Verified archive listed before publication';
  end if;

  raise notice 'PASS: Verified archive hidden';

  -- Simulate publication in isolated CI only.

  update public.season_archives
  set
    status = 'published',
    commissioner_approved = true,
    published_at = now()
  where id = v_first_id;

  v_result :=
    public.season_archive_read(2026);

  if v_result ->> 'status' <> 'available'
  then
    raise exception 'Published archive unavailable';
  end if;

  v_archive :=
    v_result -> 'archive';

  if (v_archive ->> 'revision')::integer <> 1
  then
    raise exception 'Incorrect published revision';
  end if;

  if jsonb_array_length(
    v_archive -> 'managers'
  ) <> 10
  then
    raise exception 'Manager retrieval mismatch';
  end if;

  if jsonb_array_length(
    v_archive -> 'weeks'
  ) <> 17
  then
    raise exception 'Weekly retrieval mismatch';
  end if;

  if jsonb_array_length(
    v_archive -> 'weeklyTrophies'
  ) <> 34
  then
    raise exception 'Weekly trophy retrieval mismatch';
  end if;

  if jsonb_array_length(
    v_archive -> 'awards'
  ) <> 14
  then
    raise exception 'Annual award retrieval mismatch';
  end if;

  if jsonb_array_length(
    v_archive -> 'awardRecipients'
  ) <> 14
  then
    raise exception 'Annual recipient retrieval mismatch';
  end if;

  if jsonb_array_length(
    v_archive -> 'superlatives'
  ) <> 22
  then
    raise exception 'Superlative retrieval mismatch';
  end if;

  raise notice 'PASS: Complete published archive retrieved';

  -- Verify private fields are not returned.

  if position(
    'PRIVATE_FIXTURE_' in v_result::text
  ) > 0
  then
    raise exception 'Private archive information exposed';
  end if;

  if position(
    repeat('a', 64) in v_result::text
  ) > 0
  then
    raise exception 'Source fingerprint exposed';
  end if;

  raise notice 'PASS: Private archive information excluded';

  -- Verify annual BUM remains a team trophy.

  if not exists (
    select 1
    from jsonb_array_elements(
      v_archive -> 'awardRecipients'
    ) as x(r)
    where r ->> 'awardId' = 'bum-of-year'
      and r ->> 'managerId' = 'fixture-10'
      and (r ->> 'value')::numeric = 14
      and r ->> 'unit' = 'trophies'
      and r -> 'playerName' = 'null'::jsonb
  )
  then
    raise exception 'Annual BUM retrieval incorrect';
  end if;

  raise notice 'PASS: Annual BUM team trophy preserved';

  -- Verify the published archive directory.

  v_list :=
    public.season_archive_list();

  if jsonb_array_length(v_list) <> 1
    or v_list -> 0 ->> 'championManagerId'
      <> 'fixture-1'
  then
    raise exception 'Archive directory incorrect';
  end if;

  raise notice 'PASS: Published archive directory';

  -- Add a newer draft revision.

  insert into public.season_archives (
    season_year,
    revision,
    schema_version,
    source_fingerprint,
    status,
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
    total_matchups,
    summary
  )
  select
    season_year,
    2,
    schema_version,
    repeat('b', 64),
    'draft',
    season_complete,
    historical_coverage_verified,
    standings_verified,
    player_coverage_verified,
    source_access_authorized,
    retention_authorized,
    authorization_evidence,
    false,
    start_week,
    regular_season_end_week,
    championship_week,
    participant_count,
    regular_season_matchups,
    playoff_matchups,
    total_matchups,
    '{}'::jsonb
  from public.season_archives
  where id = v_first_id
  returning id into v_second_id;

  v_result :=
    public.season_archive_read(2026);

  if (
    v_result -> 'archive' ->> 'revision'
  )::integer <> 1
  then
    raise exception 'Newer draft replaced published archive';
  end if;

  raise notice 'PASS: Newer draft does not replace publication';

  -- Ensure incomplete published archives are rejected.

  update public.season_archive_awards
  set status = 'awaiting-review'
  where archive_id = v_first_id
    and award_key = 'manager-of-year';

  v_failed := false;

  begin
    perform public.season_archive_read(2026);
  exception
    when raise_exception then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Incomplete published awards exposed';
  end if;

  if public.season_archive_list()
    <> '[]'::jsonb
  then
    raise exception 'Incomplete award archive listed';
  end if;

  update public.season_archive_awards
  set status = 'approved'
  where archive_id = v_first_id
    and award_key = 'manager-of-year';

  raise notice 'PASS: Incomplete annual awards blocked';

  -- Superseded revisions must remain hidden.

  update public.season_archives
  set
    status = 'superseded',
    superseded_at = now()
  where id = v_first_id;

  if public.season_archive_read(2026)
    ->> 'status' <> 'unavailable'
  then
    raise exception 'Superseded archive exposed';
  end if;

  if public.season_archive_list()
    <> '[]'::jsonb
  then
    raise exception 'Superseded archive listed';
  end if;

  raise notice 'PASS: Superseded archives hidden';

  select count(*)
  into v_count
  from public.season_archives;

  if v_count <> 2 then
    raise exception 'Unexpected archive count';
  end if;

  raise notice 'SUCCESS: Archive reader regression tests passed';

end;
$$;

rollback;