begin;

create or replace function public.season_archive_write(
  p_payload jsonb,
  p_fingerprint text
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_header jsonb;
  v_season integer;
  v_revision integer;
  v_archive_id uuid;
  v_existing_id uuid;
  v_existing_revision integer;
  v_participants integer;
  v_start_week integer;
  v_regular_end integer;
  v_championship_week integer;
  v_key text;
  v_count integer;
  v_expected integer;
begin
  if jsonb_typeof(p_payload)
    is distinct from 'object'
  then
    raise exception 'Invalid archive payload';
  end if;

  if p_fingerprint is null
    or p_fingerprint !~ '^[a-f0-9]{64}$'
  then
    raise exception 'Invalid archive fingerprint';
  end if;

  v_header := p_payload -> 'header';

  if jsonb_typeof(v_header)
    is distinct from 'object'
  then
    raise exception 'Missing archive header';
  end if;

  foreach v_key in array array[
    'managers',
    'weeks',
    'weeklyTrophies',
    'awards',
    'awardRecipients',
    'superlatives'
  ]
  loop
    if jsonb_typeof(p_payload -> v_key)
      is distinct from 'array'
    then
      raise exception
        'Invalid archive collection: %',
        v_key;
    end if;
  end loop;

  if v_header ->> 'schema_version'
    is distinct from '1.0.0'
  then
    raise exception 'Unsupported schema version';
  end if;

  if v_header ->> 'status'
    is distinct from 'draft'
  then
    raise exception 'Only draft archives may be created';
  end if;

  if v_header -> 'commissioner_approved'
    is distinct from 'false'::jsonb
  then
    raise exception
      'Commissioner approval cannot be assigned by writer';
  end if;

  foreach v_key in array array[
    'season_complete',
    'historical_coverage_verified',
    'standings_verified',
    'player_coverage_verified',
    'source_access_authorized',
    'retention_authorized'
  ]
  loop
    if v_header -> v_key
      is distinct from 'true'::jsonb
    then
      raise exception
        'Required archive verification missing: %',
        v_key;
    end if;
  end loop;

  if coalesce(
    btrim(v_header ->> 'authorization_evidence'),
    ''
  ) = ''
  then
    raise exception 'Authorization evidence required';
  end if;

  v_season :=
    (v_header ->> 'season_year')::integer;

  v_participants :=
    (v_header ->> 'participant_count')::integer;

  v_start_week :=
    (v_header ->> 'start_week')::integer;

  v_regular_end :=
    (v_header ->> 'regular_season_end_week')::integer;

  v_championship_week :=
    (v_header ->> 'championship_week')::integer;

  if v_season is null
    or v_season not between 2020 and 2100
  then
    raise exception 'Invalid archive season';
  end if;

  if v_participants is null
    or v_participants < 8
    or v_participants % 2 <> 0
  then
    raise exception 'Invalid participant count';
  end if;

  if v_start_week is null
    or v_regular_end is null
    or v_championship_week is null
    or v_start_week < 1
    or v_regular_end < v_start_week
    or v_championship_week <> v_regular_end + 3
    or v_championship_week >
      (case
        when v_season = 2020 then 17
        else 18
      end)
  then
    raise exception 'Invalid season calendar';
  end if;

  if jsonb_array_length(
    p_payload -> 'managers'
  ) <> v_participants
  then
    raise exception 'Manager count mismatch';
  end if;

  if jsonb_array_length(
    p_payload -> 'weeks'
  ) <> v_championship_week - v_start_week + 1
  then
    raise exception 'Weekly coverage mismatch';
  end if;

  if jsonb_array_length(
    p_payload -> 'awards'
  ) <> 14
  then
    raise exception 'Expected fourteen annual awards';
  end if;

  if jsonb_array_length(
    p_payload -> 'superlatives'
  ) <> 22
  then
    raise exception 'Expected twenty-two superlatives';
  end if;

  -- Serialize archive creation for the same season.
  -- The lock is automatically released at transaction end.

  perform pg_advisory_xact_lock(
    731008,
    v_season
  );

  select
    id,
    revision
  into
    v_existing_id,
    v_existing_revision
  from public.season_archives
  where season_year = v_season
    and source_fingerprint = p_fingerprint;

  if found then
    return jsonb_build_object(
      'status', 'existing',
      'archiveId', v_existing_id,
      'season', v_season,
      'revision', v_existing_revision,
      'fingerprint', p_fingerprint,
      'created', false,
      'published', false
    );
  end if;

  select coalesce(max(revision), 0) + 1
  into v_revision
  from public.season_archives
  where season_year = v_season;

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
    v_season,
    v_revision,
    '1.0.0',
    p_fingerprint,
    'draft',
    true,
    true,
    true,
    true,
    true,
    true,
    btrim(v_header ->> 'authorization_evidence'),
    false,
    v_start_week,
    v_regular_end,
    v_championship_week,
    v_participants,
    (v_header ->> 'regular_season_matchups')::integer,
    (v_header ->> 'playoff_matchups')::integer,
    (v_header ->> 'total_matchups')::integer,
    v_header -> 'summary'
  )
  returning id into v_archive_id;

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
    v_archive_id,
    x.manager_key,
    x.manager_name,
    x.team_name,
    x.final_rank,
    x.championship_winner,
    x.playoff_participant,
    x.regular_season_statistics,
    x.playoff_statistics,
    x.combined_statistics,
    x.regular_season_goat_trophies,
    x.regular_season_bum_trophies,
    x.playoff_goat_trophies,
    x.playoff_bum_trophies
  from jsonb_to_recordset(
    p_payload -> 'managers'
  ) as x (
    manager_key text,
    manager_name text,
    team_name text,
    final_rank integer,
    championship_winner boolean,
    playoff_participant boolean,
    regular_season_statistics jsonb,
    playoff_statistics jsonb,
    combined_statistics jsonb,
    regular_season_goat_trophies integer,
    regular_season_bum_trophies integer,
    playoff_goat_trophies integer,
    playoff_bum_trophies integer
  );

  if exists (
    select 1
    from public.season_archive_managers
    where archive_id = v_archive_id
      and final_rank > v_participants
  )
  then
    raise exception 'Invalid final standings rank';
  end if;

  if (
    select count(*)
    from public.season_archive_managers
    where archive_id = v_archive_id
      and championship_winner
  ) <> 1
  then
    raise exception 'Expected exactly one champion';
  end if;

  if (
    select count(*)
    from public.season_archive_managers
    where archive_id = v_archive_id
      and playoff_participant
  ) <> 8
  then
    raise exception 'Expected eight playoff participants';
  end if;

  insert into public.season_archive_weeks (
    archive_id,
    week,
    is_playoffs,
    team_count,
    highest_score,
    lowest_score
  )
  select
    v_archive_id,
    x.week,
    x.is_playoffs,
    x.team_count,
    x.highest_score,
    x.lowest_score
  from jsonb_to_recordset(
    p_payload -> 'weeks'
  ) as x (
    week integer,
    is_playoffs boolean,
    team_count integer,
    highest_score numeric,
    lowest_score numeric
  );

  if exists (
    select 1
    from public.season_archive_weeks w
    where w.archive_id = v_archive_id
      and (
        w.week < v_start_week
        or w.week > v_championship_week
        or w.is_playoffs <>
          (w.week > v_regular_end)
        or w.team_count <>
          (case
            when w.week <= v_regular_end
              then v_participants
            when w.week = v_regular_end + 1
              then 8
            when w.week = v_regular_end + 2
              then 4
            else 2
          end)
      )
  )
  then
    raise exception 'Weekly schedule does not reconcile';
  end if;

  insert into public.season_archive_weekly_trophies (
    archive_id,
    week,
    trophy_type,
    manager_key,
    team_name,
    score
  )
  select
    v_archive_id,
    x.week,
    x.trophy_type,
    x.manager_key,
    x.team_name,
    x.score
  from jsonb_to_recordset(
    p_payload -> 'weeklyTrophies'
  ) as x (
    week integer,
    trophy_type text,
    manager_key text,
    team_name text,
    score numeric
  );

  if exists (
    select 1
    from public.season_archive_weekly_trophies t
    join public.season_archive_weeks w
      on w.archive_id = t.archive_id
      and w.week = t.week
    where t.archive_id = v_archive_id
      and t.score <>
        (case
          when t.trophy_type = 'goat'
            then w.highest_score
          else w.lowest_score
        end)
  )
  then
    raise exception 'Weekly trophy score mismatch';
  end if;

  if exists (
    select 1
    from public.season_archive_weeks w
    cross join (
      values ('goat'), ('bum')
    ) as kinds(trophy_type)
    where w.archive_id = v_archive_id
      and not exists (
        select 1
        from public.season_archive_weekly_trophies t
        where t.archive_id = w.archive_id
          and t.week = w.week
          and t.trophy_type = kinds.trophy_type
      )
  )
  then
    raise exception 'Missing weekly trophy recipient';
  end if;

  if exists (
    select 1
    from public.season_archive_managers m
    cross join (
      values
        ('goat', false),
        ('bum', false),
        ('goat', true),
        ('bum', true)
    ) as kinds(trophy_type, is_playoffs)
    where m.archive_id = v_archive_id
      and (
        select count(*)
        from public.season_archive_weekly_trophies t
        join public.season_archive_weeks w
          on w.archive_id = t.archive_id
          and w.week = t.week
        where t.archive_id = m.archive_id
          and t.manager_key = m.manager_key
          and t.trophy_type = kinds.trophy_type
          and w.is_playoffs = kinds.is_playoffs
      ) <>
      (case
        when kinds.trophy_type = 'goat'
          and not kinds.is_playoffs
          then m.regular_season_goat_trophies

        when kinds.trophy_type = 'bum'
          and not kinds.is_playoffs
          then m.regular_season_bum_trophies

        when kinds.trophy_type = 'goat'
          and kinds.is_playoffs
          then m.playoff_goat_trophies

        else m.playoff_bum_trophies
      end)
  )
  then
    raise exception 'Manager trophy totals do not reconcile';
  end if;

  insert into public.season_archive_awards (
    archive_id,
    award_key,
    award_name,
    award_group,
    selection_method,
    status,
    explanation
  )
  select
    v_archive_id,
    x.award_key,
    x.award_name,
    x.award_group,
    x.selection_method,
    x.status,
    x.explanation
  from jsonb_to_recordset(
    p_payload -> 'awards'
  ) as x (
    award_key text,
    award_name text,
    award_group text,
    selection_method text,
    status text,
    explanation text
  );

  if exists (
    select 1
    from public.season_archive_awards a
    where a.archive_id = v_archive_id
      and (
        a.award_key not in (
          'champion',
          'manager-of-year',
          'league-mvp',
          'goat-of-year',
          'highest-scoring-team',
          'draft-steal',
          'trade-of-year',
          'performance-of-year',
          'bum-of-year',
          'collapse',
          'draft-disaster',
          'trade-robbery',
          'worst-weekly-score',
          'last-place'
        )
        or a.selection_method <>
          (case
            when a.award_key in (
              'champion',
              'goat-of-year',
              'highest-scoring-team',
              'performance-of-year',
              'bum-of-year',
              'worst-weekly-score',
              'last-place'
            )
            then 'automatic'
            else 'review'
          end)
        or a.status <>
          (case
            when a.selection_method = 'automatic'
              then 'calculated'
            else 'awaiting-review'
          end)
      )
  )
  then
    raise exception 'Invalid annual award definitions';
  end if;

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
  select
    v_archive_id,
    x.award_key,
    x.recipient_key,
    x.manager_key,
    x.team_name,
    x.player_name,
    x.award_value,
    x.award_unit,
    x.week,
    x.evidence
  from jsonb_to_recordset(
    p_payload -> 'awardRecipients'
  ) as x (
    award_key text,
    recipient_key text,
    manager_key text,
    team_name text,
    player_name text,
    award_value numeric,
    award_unit text,
    week integer,
    evidence text
  );

  if exists (
    select 1
    from public.season_archive_awards a
    where a.archive_id = v_archive_id
      and (
        (a.selection_method = 'automatic')
        <>
        exists (
          select 1
          from public.season_archive_award_recipients r
          where r.archive_id = a.archive_id
            and r.award_key = a.award_key
        )
      )
  )
  then
    raise exception 'Annual award recipient mismatch';
  end if;

  foreach v_key in array array['goat', 'bum']
  loop
    select max(
      case
        when v_key = 'goat'
          then regular_season_goat_trophies
        else regular_season_bum_trophies
      end
    )
    into v_expected
    from public.season_archive_managers
    where archive_id = v_archive_id;

    if exists (
      select 1
      from public.season_archive_managers m
      where m.archive_id = v_archive_id
        and (
          (
            case
              when v_key = 'goat'
                then m.regular_season_goat_trophies
              else m.regular_season_bum_trophies
            end
          ) = v_expected
        )
        <>
        exists (
          select 1
          from public.season_archive_award_recipients r
          where r.archive_id = m.archive_id
            and r.manager_key = m.manager_key
            and r.award_key = v_key || '-of-year'
            and r.award_value = v_expected
            and r.award_unit = 'trophies'
            and r.player_name is null
        )
    )
    then
      raise exception
        'Annual % trophy winners do not reconcile',
        v_key;
    end if;

    if exists (
      select 1
      from public.season_archive_award_recipients r
      where r.archive_id = v_archive_id
        and r.award_key = v_key || '-of-year'
        and r.award_value is distinct from v_expected
    )
    then
      raise exception
        'Annual % trophy count mismatch',
        v_key;
    end if;
  end loop;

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
    v_archive_id,
    x.category,
    x.superlative_key,
    x.superlative_name,
    x.description,
    x.unit,
    x.scope,
    x.status,
    x.winners
  from jsonb_to_recordset(
    p_payload -> 'superlatives'
  ) as x (
    category text,
    superlative_key text,
    superlative_name text,
    description text,
    unit text,
    scope text,
    status text,
    winners jsonb
  );

  select count(*)
  into v_count
  from public.season_archive_superlatives
  where archive_id = v_archive_id
    and category = 'manager';

  if v_count <> 12 then
    raise exception 'Manager superlative count mismatch';
  end if;

  select count(*)
  into v_count
  from public.season_archive_superlatives
  where archive_id = v_archive_id
    and category = 'player';

  if v_count <> 10 then
    raise exception 'Player superlative count mismatch';
  end if;

  insert into public.season_archive_events (
    archive_id,
    event_type,
    actor_reference,
    details
  )
  values (
    v_archive_id,
    'created',
    'season-archive-writer',
    jsonb_build_object(
      'season', v_season,
      'revision', v_revision,
      'fingerprint', p_fingerprint,
      'status', 'draft',
      'publicationEnabled', false
    )
  );

  return jsonb_build_object(
    'status', 'created',
    'archiveId', v_archive_id,
    'season', v_season,
    'revision', v_revision,
    'fingerprint', p_fingerprint,
    'created', true,
    'published', false
  );
end;
$$;

revoke all on function
  public.season_archive_write(jsonb, text)
from public, anon, authenticated, service_role;

commit;