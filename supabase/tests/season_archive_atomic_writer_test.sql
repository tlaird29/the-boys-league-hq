begin;

do $$
declare
  v_payload jsonb;
  v_changed jsonb;
  v_invalid jsonb;

  v_first jsonb;
  v_duplicate jsonb;
  v_second jsonb;

  v_first_id uuid;
  v_second_id uuid;

  v_managers jsonb;
  v_weeks jsonb;
  v_trophies jsonb;
  v_awards jsonb;
  v_recipients jsonb;
  v_superlatives jsonb;

  v_role text;
  v_count integer;
  v_failed boolean;

  v_fingerprint text := repeat('a', 64);
  v_second_fingerprint text := repeat('b', 64);
  v_invalid_fingerprint text := repeat('c', 64);

begin

  -- Verify application execution remains disabled.

  foreach v_role in array array[
    'anon',
    'authenticated',
    'service_role'
  ]
  loop
    if has_function_privilege(
      v_role,
      'public.season_archive_write(jsonb,text)',
      'EXECUTE'
    )
    then
      raise exception
        'Unexpected writer access for %',
        v_role;
    end if;
  end loop;

  if (
    select prosecdef
    from pg_proc
    where oid =
      'public.season_archive_write(jsonb,text)'::regprocedure
  )
  then
    raise exception 'Writer must use security invoker';
  end if;

  raise notice 'PASS: Writer permissions locked';

  -- Build a fictional completed season.

  select jsonb_agg(
    jsonb_build_object(
      'manager_key', 'fixture-' || n,
      'manager_name', 'Fictional Manager ' || n,
      'team_name', 'Fictional Team ' || n,
      'final_rank', n,
      'championship_winner', n = 1,
      'playoff_participant', n <= 8,

      'regular_season_statistics',
        jsonb_build_object('games', 14),

      'playoff_statistics',
        json_build_object(
          'games',
          case
            when n <= 2 then 3
            when n <= 4 then 2
            when n <= 8 then 1
            else 0
          end
        )::jsonb,

      'combined_statistics',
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

      'regular_season_goat_trophies',
        case when n = 1 then 14 else 0 end,

      'regular_season_bum_trophies',
        case when n = 10 then 14 else 0 end,

      'playoff_goat_trophies',
        case when n = 1 then 3 else 0 end,

      'playoff_bum_trophies',
        case when n = 2 then 3 else 0 end
    )
    order by n
  )
  into v_managers
  from generate_series(1, 10) as g(n);

  select jsonb_agg(
    jsonb_build_object(
      'week', n,
      'is_playoffs', n > 14,
      'team_count',
        case
          when n <= 14 then 10
          when n = 15 then 8
          when n = 16 then 4
          else 2
        end,
      'highest_score', 150,
      'lowest_score', 80
    )
    order by n
  )
  into v_weeks
  from generate_series(1, 17) as g(n);

  select jsonb_agg(
    jsonb_build_object(
      'week', n,
      'trophy_type', k.kind,
      'manager_key',
        case
          when k.kind = 'goat'
            then 'fixture-1'
          when n <= 14
            then 'fixture-10'
          else 'fixture-2'
        end,
      'team_name',
        case
          when k.kind = 'goat'
            then 'Fictional Team 1'
          when n <= 14
            then 'Fictional Team 10'
          else 'Fictional Team 2'
        end,
      'score',
        case
          when k.kind = 'goat' then 150
          else 80
        end
    )
    order by n, k.kind
  )
  into v_trophies
  from generate_series(1, 17) as g(n)
  cross join (
    values ('goat'), ('bum')
  ) as k(kind);

  select jsonb_agg(
    jsonb_build_object(
      'award_key', a.key,
      'award_name', a.key,
      'award_group', a.award_group,
      'selection_method', a.method,
      'status',
        case
          when a.method = 'automatic'
            then 'calculated'
          else 'awaiting-review'
        end,
      'explanation', 'Fictional regression evidence'
    )
    order by a.key
  )
  into v_awards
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
  ) as a(key, award_group, method);

  select jsonb_agg(
    jsonb_build_object(
      'award_key', a.key,
      'recipient_key', a.key || '-recipient',
      'manager_key',
        case
          when a.key in (
            'bum-of-year',
            'worst-weekly-score',
            'last-place'
          )
          then 'fixture-10'
          else 'fixture-1'
        end,
      'team_name',
        case
          when a.key in (
            'bum-of-year',
            'worst-weekly-score',
            'last-place'
          )
          then 'Fictional Team 10'
          else 'Fictional Team 1'
        end,
      'player_name', null,
      'award_value',
        case
          when a.key in (
            'goat-of-year',
            'bum-of-year'
          )
          then 14
          else null
        end,
      'award_unit',
        case
          when a.key in (
            'goat-of-year',
            'bum-of-year'
          )
          then 'trophies'
          else null
        end,
      'week', null,
      'evidence', 'Fictional award evidence'
    )
    order by a.key
  )
  into v_recipients
  from (
    values
      ('champion'),
      ('goat-of-year'),
      ('highest-scoring-team'),
      ('performance-of-year'),
      ('bum-of-year'),
      ('worst-weekly-score'),
      ('last-place')
  ) as a(key);

  select jsonb_agg(
    jsonb_build_object(
      'category',
        case
          when n <= 12 then 'manager'
          else 'player'
        end,
      'superlative_key', 'fixture-' || n,
      'superlative_name', 'Fictional Superlative ' || n,
      'description', 'Database regression fixture',
      'unit', 'points',
      'scope', 'combined',
      'status', 'unavailable',
      'winners', '[]'::jsonb
    )
    order by n
  )
  into v_superlatives
  from generate_series(1, 22) as g(n);

  v_payload := jsonb_build_object(
    'header',
      jsonb_build_object(
        'season_year', 2026,
        'schema_version', '1.0.0',
        'status', 'draft',
        'season_complete', true,
        'historical_coverage_verified', true,
        'standings_verified', true,
        'player_coverage_verified', true,
        'source_access_authorized', true,
        'retention_authorized', true,
        'authorization_evidence',
          'Fictional CI authorization',
        'commissioner_approved', false,
        'start_week', 1,
        'regular_season_end_week', 14,
        'championship_week', 17,
        'participant_count', 10,
        'regular_season_matchups', 70,
        'playoff_matchups', 7,
        'total_matchups', 77,
        'summary', '{}'::jsonb
      ),

    'managers', v_managers,
    'weeks', v_weeks,
    'weeklyTrophies', v_trophies,
    'awards', v_awards,
    'awardRecipients', v_recipients,
    'superlatives', v_superlatives
  );

  -- Create the first revision.

  v_first := public.season_archive_write(
    v_payload,
    v_fingerprint
  );

  if v_first ->> 'status' <> 'created'
    or (v_first ->> 'revision')::integer <> 1
  then
    raise exception 'First archive creation failed';
  end if;

  v_first_id :=
    (v_first ->> 'archiveId')::uuid;

  raise notice 'PASS: First revision created';

  if (
    select count(*)
    from public.season_archive_managers
    where archive_id = v_first_id
  ) <> 10
  then
    raise exception 'Manager insertion failed';
  end if;

  if (
    select count(*)
    from public.season_archive_weeks
    where archive_id = v_first_id
  ) <> 17
  then
    raise exception 'Week insertion failed';
  end if;

  if (
    select count(*)
    from public.season_archive_weekly_trophies
    where archive_id = v_first_id
  ) <> 34
  then
    raise exception 'Weekly trophy insertion failed';
  end if;

  if (
    select count(*)
    from public.season_archive_awards
    where archive_id = v_first_id
  ) <> 14
  then
    raise exception 'Annual award insertion failed';
  end if;

  if (
    select count(*)
    from public.season_archive_award_recipients
    where archive_id = v_first_id
  ) <> 7
  then
    raise exception 'Award recipient insertion failed';
  end if;

  if (
    select count(*)
    from public.season_archive_superlatives
    where archive_id = v_first_id
  ) <> 22
  then
    raise exception 'Superlative insertion failed';
  end if;

  if (
    select count(*)
    from public.season_archive_events
    where archive_id = v_first_id
      and event_type = 'created'
  ) <> 1
  then
    raise exception 'Archive audit event missing';
  end if;

  raise notice 'PASS: All eight archive tables populated';

  -- Repeating the fingerprint must not create a revision.

  v_duplicate := public.season_archive_write(
    v_payload,
    v_fingerprint
  );

  if v_duplicate ->> 'status' <> 'existing'
    or (v_duplicate ->> 'archiveId')::uuid
      <> v_first_id
  then
    raise exception 'Duplicate archive prevention failed';
  end if;

  if (
    select count(*)
    from public.season_archives
    where season_year = 2026
  ) <> 1
  then
    raise exception 'Duplicate archive inserted';
  end if;

  raise notice 'PASS: Duplicate fingerprint is idempotent';

  -- Simulate an existing published archive.

  update public.season_archives
  set
    status = 'published',
    commissioner_approved = true,
    verified_at = now(),
    published_at = now()
  where id = v_first_id;

  -- A changed archive must receive a new revision.

  v_changed := jsonb_set(
    v_payload,
    '{header,authorization_evidence}',
    '"Updated fictional authorization"'::jsonb
  );

  v_second := public.season_archive_write(
    v_changed,
    v_second_fingerprint
  );

  v_second_id :=
    (v_second ->> 'archiveId')::uuid;

  if (v_second ->> 'revision')::integer <> 2
    or v_second_id = v_first_id
  then
    raise exception 'Revision allocation failed';
  end if;

  if not exists (
    select 1
    from public.season_archives
    where id = v_first_id
      and status = 'published'
      and revision = 1
      and source_fingerprint = v_fingerprint
  )
  then
    raise exception 'Published archive was modified';
  end if;

  if not exists (
    select 1
    from public.season_archives
    where id = v_second_id
      and status = 'draft'
      and revision = 2
      and commissioner_approved = false
      and published_at is null
  )
  then
    raise exception 'New revision must remain a draft';
  end if;

  raise notice 'PASS: Published revision preserved';

  -- Fail late in the transaction using an invalid superlative.

  v_invalid := jsonb_set(
    v_payload,
    '{superlatives,21,status}',
    '"invalid-status"'::jsonb
  );

  v_failed := false;

  begin
    perform public.season_archive_write(
      v_invalid,
      v_invalid_fingerprint
    );
  exception
    when check_violation then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Invalid superlative was accepted';
  end if;

  if exists (
    select 1
    from public.season_archives
    where source_fingerprint = v_invalid_fingerprint
  )
  then
    raise exception 'Failed archive was not rolled back';
  end if;

  if (
    select count(*)
    from public.season_archive_managers
  ) <> 20
  then
    raise exception 'Partial manager rows remain';
  end if;

  if (
    select count(*)
    from public.season_archive_weeks
  ) <> 34
  then
    raise exception 'Partial week rows remain';
  end if;

  if (
    select count(*)
    from public.season_archive_weekly_trophies
  ) <> 68
  then
    raise exception 'Partial trophy rows remain';
  end if;

  if (
    select count(*)
    from public.season_archive_awards
  ) <> 28
  then
    raise exception 'Partial award rows remain';
  end if;

  if (
    select count(*)
    from public.season_archive_award_recipients
  ) <> 14
  then
    raise exception 'Partial recipient rows remain';
  end if;

  if (
    select count(*)
    from public.season_archive_superlatives
  ) <> 44
  then
    raise exception 'Partial superlative rows remain';
  end if;

  if (
    select count(*)
    from public.season_archive_events
  ) <> 2
  then
    raise exception 'Unexpected archive audit rows remain';
  end if;

  raise notice 'PASS: Late failure rolls back all inserts';

  -- Verify annual BUM cannot use an incorrect trophy count.

  select jsonb_agg(
    case
      when r ->> 'award_key' = 'bum-of-year'
      then jsonb_set(
        r,
        '{award_value}',
        '13'::jsonb
      )
      else r
    end
  )
  into v_recipients
  from jsonb_array_elements(
    v_payload -> 'awardRecipients'
  ) as x(r);

  v_invalid := jsonb_set(
    v_payload,
    '{awardRecipients}',
    v_recipients
  );

  v_failed := false;

  begin
    perform public.season_archive_write(
      v_invalid,
      repeat('d', 64)
    );
  exception
    when raise_exception then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Incorrect annual BUM count accepted';
  end if;

  raise notice 'PASS: Annual BUM trophy reconciliation';

  -- Verify unauthorized source access is rejected.

  v_invalid := jsonb_set(
    v_payload,
    '{header,source_access_authorized}',
    'false'::jsonb
  );

  v_failed := false;

  begin
    perform public.season_archive_write(
      v_invalid,
      repeat('e', 64)
    );
  exception
    when raise_exception then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Unauthorized source accepted';
  end if;

  raise notice 'PASS: Source authorization required';

  -- Verify publication through the writer is rejected.

  v_invalid := jsonb_set(
    v_payload,
    '{header,status}',
    '"published"'::jsonb
  );

  v_failed := false;

  begin
    perform public.season_archive_write(
      v_invalid,
      repeat('f', 64)
    );
  exception
    when raise_exception then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Direct publication accepted';
  end if;

  raise notice 'PASS: Direct publication blocked';

  -- Failed transactions must not consume revisions.

  v_changed := jsonb_set(
    v_payload,
    '{header,authorization_evidence}',
    '"Third fictional authorization"'::jsonb
  );

  v_second := public.season_archive_write(
    v_changed,
    repeat('1', 64)
  );

  if (v_second ->> 'revision')::integer <> 3
  then
    raise exception 'Failed writes consumed revisions';
  end if;

  raise notice 'PASS: Failed writes do not consume revisions';

  select count(*)
  into v_count
  from public.season_archives;

  if v_count <> 3 then
    raise exception 'Unexpected final archive count';
  end if;

  raise notice 'SUCCESS: Atomic archive writer tests passed';

end;
$$;

rollback;