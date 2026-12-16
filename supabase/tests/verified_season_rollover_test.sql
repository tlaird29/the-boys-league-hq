begin;

do $$
declare
  v_function text :=
    'public.register_verified_next_fantasy_season(integer,text,integer,text,text,text,text,text,timestamp with time zone,boolean,boolean,boolean)';

begin

  if has_function_privilege(
    'anon',
    v_function,
    'EXECUTE'
  ) then
    raise exception
      'Anonymous rollover access is enabled.';
  end if;

  if has_function_privilege(
    'authenticated',
    v_function,
    'EXECUTE'
  ) then
    raise exception
      'Member rollover access is enabled.';
  end if;

  if not has_function_privilege(
    'service_role',
    v_function,
    'EXECUTE'
  ) then
    raise exception
      'Service rollover access is missing.';
  end if;

  if has_function_privilege(
    'service_role',
    'public.register_next_fantasy_season(integer,text,integer,text,text,text,timestamp with time zone)',
    'EXECUTE'
  ) then
    raise exception
      'Legacy season registration bypass remains enabled.';
  end if;

  if has_table_privilege(
    'service_role',
    'public.fantasy_season_transitions',
    'INSERT'
  ) or has_table_privilege(
    'service_role',
    'public.fantasy_season_transitions',
    'UPDATE'
  ) or has_table_privilege(
    'service_role',
    'public.fantasy_season_transitions',
    'DELETE'
  ) then
    raise exception
      'Transition receipts can be modified directly.';
  end if;

end;
$$;


insert into public.fantasy_season_registry (
  season,
  league_key,
  league_name,
  status,
  archive_verified,
  authorization_reference,
  discovered_at
)
values (
  2020,
  '100.l.123',
  'Synthetic Test League',
  'active',
  false,
  'synthetic-historical-authorization',
  now()
);


do $$
declare
  v_result text;

begin

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      true,
      true,
      false
    );

  if v_result is distinct from
    'awaiting-finalization'
  then
    raise exception
      'Incomplete finale was not rejected: %',
      v_result;
  end if;

  if exists (
    select 1
    from public.fantasy_season_registry r
    where r.season = 2021
  ) then
    raise exception
      'Unverified new season was created.';
  end if;

end;
$$;


-- Synthetic published season archive.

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
  verified_at,
  published_at
)
values (
  2020,
  1,
  '1.0.0',
  repeat('a', 64),
  'published',
  true,
  true,
  true,
  true,
  true,
  true,
  'synthetic-archive-authorization',
  true,
  1,
  13,
  16,
  10,
  65,
  7,
  72,
  now(),
  now()
);


-- Synthetic published annual award edition.

insert into public.annual_award_editions (
  season,
  revision,
  status,
  source,
  authorization_reference,
  historical_coverage_verified,
  season_complete,
  review_payload,
  approved_by,
  approved_at,
  published_at
)
values (
  2020,
  1,
  'published',
  'yahoo',
  'synthetic-award-authorization',
  true,
  true,
  jsonb_build_object(
    'season', 2020,
    'revision', 1,
    'status', 'approved',
    'approvedBy', 'synthetic-commissioner'
  ),
  'synthetic-commissioner',
  now(),
  now()
);


-- Synthetic published career-record snapshot.

insert into public.career_record_snapshots (
  fingerprint,
  start_season,
  through_season,
  seasons_verified,
  matchups_verified,
  completed_championships,
  excluded_consolation_matchups,
  coverage_percentage,
  records,
  source,
  authorization_reference,
  status,
  commissioner_approved,
  verified_at,
  published_at
)
values (
  repeat('b', 64),
  2020,
  2020,
  1,
  72,
  1,
  0,
  100,
  '{"synthetic":true}'::jsonb,
  'yahoo',
  'synthetic-historical-authorization',
  'published',
  true,
  now(),
  now()
);


do $$
declare
  v_result text;

begin

  if not public.get_rollover_finalization_evidence(
    2020,
    'synthetic-historical-authorization',
    'synthetic-archive-authorization',
    'synthetic-award-authorization'
  ) then
    raise exception
      'Published finalization evidence was not recognized.';
  end if;

  if public.get_rollover_finalization_evidence(
    2020,
    'synthetic-historical-authorization',
    'wrong-archive-reference',
    'synthetic-award-authorization'
  ) then
    raise exception
      'Incorrect archive authorization was accepted.';
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2022,
      '102.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      true,
      true,
      false
    );

  if v_result is distinct from 'invalid' then
    raise exception
      'Skipped season was accepted.';
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      true,
      false,
      false
    );

  if v_result is distinct from 'invalid' then
    raise exception
      'Unverified league continuity was accepted.';
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      true,
      true,
      true
    );

  if v_result is distinct from 'invalid' then
    raise exception
      'Completed candidate season was accepted.';
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now() - interval '49 hours',
      true,
      true,
      false
    );

  if v_result is distinct from 'invalid' then
    raise exception
      'Expired season discovery was accepted.';
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      false,
      true,
      false
    );

  if v_result is distinct from 'invalid' then
    raise exception
      'Unverified commissioner identity was accepted.';
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      true,
      true,
      false
    );

  if v_result is distinct from 'registered' then
    raise exception
      'Verified rollover failed: %',
      v_result;
  end if;

  if not exists (
    select 1
    from public.fantasy_season_registry r
    where r.season = 2020
      and r.league_key = '100.l.123'
      and r.status = 'archived'
      and r.archive_verified = true
      and r.archived_at is not null
  ) then
    raise exception
      'Historical season was not preserved.';
  end if;

  if not exists (
    select 1
    from public.fantasy_season_registry r
    where r.season = 2021
      and r.league_key = '101.l.123'
      and r.status = 'active'
      and r.archive_verified = false
  ) then
    raise exception
      'New season inherited previous-season state.';
  end if;

  if (
    select count(*)
    from public.fantasy_season_registry r
    where r.status = 'active'
  ) <> 1 then
    raise exception
      'Multiple active seasons exist.';
  end if;

  if not exists (
    select 1
    from public.fantasy_season_transitions t
    join public.season_archives a
      on a.id = t.archive_id
    join public.career_record_snapshots c
      on c.id = t.career_snapshot_id
    join public.annual_award_editions w
      on w.season = t.previous_season
      and w.revision = t.award_revision
    where t.previous_season = 2020
      and t.next_season = 2021
      and a.status = 'published'
      and c.status = 'published'
      and w.status = 'published'
      and a.source_fingerprint =
        repeat('a', 64)
      and c.fingerprint =
        repeat('b', 64)
  ) then
    raise exception
      'Verified transition receipt or preserved records are missing.';
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.123',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      true,
      true,
      false
    );

  if v_result is distinct from
    'already-registered'
  then
    raise exception
      'Duplicate rollover recovery failed: %',
      v_result;
  end if;

  v_result :=
    public.register_verified_next_fantasy_season(
      2020,
      '100.l.123',
      2021,
      '101.l.999',
      'Synthetic Test League',
      'synthetic-historical-authorization',
      'synthetic-archive-authorization',
      'synthetic-award-authorization',
      now(),
      true,
      true,
      false
    );

  if v_result is distinct from 'conflict' then
    raise exception
      'Conflicting duplicate rollover was accepted.';
  end if;

  raise notice
    'PASS: Published finale evidence required.';

  raise notice
    'PASS: Commissioner and league continuity protected.';

  raise notice
    'PASS: Historical season preserved.';

  raise notice
    'PASS: New season starts without inherited archive verification.';

  raise notice
    'PASS: Duplicate transitions safely rejected or reconciled.';

end;
$$;

rollback;