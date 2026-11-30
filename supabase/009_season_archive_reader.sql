begin;

create or replace function public.season_archive_read(
  p_season integer
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_archive public.season_archives%rowtype;

  v_managers jsonb;
  v_weeks jsonb;
  v_trophies jsonb;
  v_awards jsonb;
  v_recipients jsonb;
  v_superlatives jsonb;
begin
  if p_season is null
    or p_season not between 2020 and 2100
  then
    raise exception 'Invalid archive season';
  end if;

  select *
  into v_archive
  from public.season_archives a
  where a.season_year = p_season
    and a.status = 'published'
    and a.season_complete = true
    and a.historical_coverage_verified = true
    and a.standings_verified = true
    and a.player_coverage_verified = true
    and a.source_access_authorized = true
    and a.retention_authorized = true
    and a.commissioner_approved = true
    and a.verified_at is not null
    and a.published_at is not null
    and a.superseded_at is null
  order by a.revision desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'season', p_season,
      'status', 'unavailable',
      'archive', null,
      'databaseWrites', 0
    );
  end if;

  -- Do not expose incomplete published archives.

  if (
    select count(*)
    from public.season_archive_managers
    where archive_id = v_archive.id
  ) <> v_archive.participant_count
  then
    raise exception 'Archive manager coverage mismatch';
  end if;

  if (
    select count(*)
    from public.season_archive_weeks
    where archive_id = v_archive.id
  ) <>
    v_archive.championship_week -
    v_archive.start_week + 1
  then
    raise exception 'Archive weekly coverage mismatch';
  end if;

  if (
    select count(*)
    from public.season_archive_awards
    where archive_id = v_archive.id
  ) <> 14
  then
    raise exception 'Archive annual award coverage mismatch';
  end if;

  if (
    select count(*)
    from public.season_archive_superlatives
    where archive_id = v_archive.id
      and category = 'manager'
  ) <> 12
  then
    raise exception 'Archive manager superlative coverage mismatch';
  end if;

  if (
    select count(*)
    from public.season_archive_superlatives
    where archive_id = v_archive.id
      and category = 'player'
  ) <> 10
  then
    raise exception 'Archive player superlative coverage mismatch';
  end if;

  if exists (
    select 1
    from public.season_archive_awards a
    where a.archive_id = v_archive.id
      and (
        a.status = 'awaiting-review'
        or not exists (
          select 1
          from public.season_archive_award_recipients r
          where r.archive_id = a.archive_id
            and r.award_key = a.award_key
        )
      )
  )
  then
    raise exception 'Published archive has incomplete annual awards';
  end if;

  if exists (
    select 1
    from public.season_archive_weeks w
    cross join (
      values ('goat'), ('bum')
    ) as kinds(trophy_type)
    where w.archive_id = v_archive.id
      and not exists (
        select 1
        from public.season_archive_weekly_trophies t
        where t.archive_id = w.archive_id
          and t.week = w.week
          and t.trophy_type = kinds.trophy_type
      )
  )
  then
    raise exception 'Published archive has missing weekly trophies';
  end if;

  if exists (
    select 1
    from public.season_archive_weekly_trophies t
    join public.season_archive_weeks w
      on w.archive_id = t.archive_id
      and w.week = t.week
    where t.archive_id = v_archive.id
      and t.score <>
        (case
          when t.trophy_type = 'goat'
            then w.highest_score
          else w.lowest_score
        end)
  )
  then
    raise exception 'Published archive trophy score mismatch';
  end if;

  -- Explicitly select permitted archive fields.

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'managerId', m.manager_key,
        'managerName', m.manager_name,
        'teamName', m.team_name,
        'finalRank', m.final_rank,
        'championshipWinner', m.championship_winner,
        'playoffParticipant', m.playoff_participant,
        'regularSeason', m.regular_season_statistics,
        'playoffs', m.playoff_statistics,
        'combined', m.combined_statistics,
        'regularSeasonGoatTrophies',
          m.regular_season_goat_trophies,
        'regularSeasonBumTrophies',
          m.regular_season_bum_trophies,
        'playoffGoatTrophies',
          m.playoff_goat_trophies,
        'playoffBumTrophies',
          m.playoff_bum_trophies
      )
      order by m.final_rank
    ),
    '[]'::jsonb
  )
  into v_managers
  from public.season_archive_managers m
  where m.archive_id = v_archive.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'week', w.week,
        'isPlayoffs', w.is_playoffs,
        'teamCount', w.team_count,
        'highestScore', w.highest_score,
        'lowestScore', w.lowest_score
      )
      order by w.week
    ),
    '[]'::jsonb
  )
  into v_weeks
  from public.season_archive_weeks w
  where w.archive_id = v_archive.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'week', t.week,
        'trophyType', t.trophy_type,
        'managerId', t.manager_key,
        'managerName', m.manager_name,
        'teamName', t.team_name,
        'score', t.score,
        'isPlayoffs', w.is_playoffs
      )
      order by
        t.week,
        t.trophy_type,
        t.manager_key
    ),
    '[]'::jsonb
  )
  into v_trophies
  from public.season_archive_weekly_trophies t
  join public.season_archive_managers m
    on m.archive_id = t.archive_id
    and m.manager_key = t.manager_key
  join public.season_archive_weeks w
    on w.archive_id = t.archive_id
    and w.week = t.week
  where t.archive_id = v_archive.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'awardId', a.award_key,
        'name', a.award_name,
        'group', a.award_group,
        'method', a.selection_method,
        'status', a.status
      )
      order by
        a.award_group,
        a.award_key
    ),
    '[]'::jsonb
  )
  into v_awards
  from public.season_archive_awards a
  where a.archive_id = v_archive.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'awardId', r.award_key,
        'managerId', r.manager_key,
        'managerName', m.manager_name,
        'teamName', r.team_name,
        'playerName', r.player_name,
        'value', r.award_value,
        'unit', r.award_unit,
        'week', r.week
      )
      order by
        r.award_key,
        r.manager_key,
        r.recipient_key
    ),
    '[]'::jsonb
  )
  into v_recipients
  from public.season_archive_award_recipients r
  join public.season_archive_managers m
    on m.archive_id = r.archive_id
    and m.manager_key = r.manager_key
  where r.archive_id = v_archive.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'category', s.category,
        'id', s.superlative_key,
        'name', s.superlative_name,
        'description', s.description,
        'unit', s.unit,
        'scope', s.scope,
        'status', s.status,
        'winners', s.winners
      )
      order by
        s.category,
        s.superlative_key
    ),
    '[]'::jsonb
  )
  into v_superlatives
  from public.season_archive_superlatives s
  where s.archive_id = v_archive.id;

  return jsonb_build_object(
    'season', p_season,
    'status', 'available',

    'archive', jsonb_build_object(
      'season', v_archive.season_year,
      'revision', v_archive.revision,
      'schemaVersion', v_archive.schema_version,
      'publishedAt', v_archive.published_at,
      'startWeek', v_archive.start_week,
      'regularSeasonEndWeek',
        v_archive.regular_season_end_week,
      'championshipWeek',
        v_archive.championship_week,
      'participantCount',
        v_archive.participant_count,
      'regularSeasonMatchups',
        v_archive.regular_season_matchups,
      'playoffMatchups',
        v_archive.playoff_matchups,
      'totalMatchups',
        v_archive.total_matchups,
      'managers', v_managers,
      'weeks', v_weeks,
      'weeklyTrophies', v_trophies,
      'awards', v_awards,
      'awardRecipients', v_recipients,
      'superlatives', v_superlatives
    ),

    'databaseWrites', 0
  );
end;
$$;


-- Published season archive directory.

create or replace function public.season_archive_list()
returns jsonb
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'season', a.season_year,
        'revision', a.revision,
        'publishedAt', a.published_at,
        'participantCount', a.participant_count,
        'championManagerId', m.manager_key,
        'championManagerName', m.manager_name,
        'championTeamName', m.team_name
      )
      order by a.season_year desc
    ),
    '[]'::jsonb
  )
  from public.season_archives a
  join public.season_archive_managers m
    on m.archive_id = a.id
    and m.championship_winner = true
  where a.status = 'published'
    and a.season_complete = true
    and a.historical_coverage_verified = true
    and a.standings_verified = true
    and a.player_coverage_verified = true
    and a.source_access_authorized = true
    and a.retention_authorized = true
    and a.commissioner_approved = true
    and a.verified_at is not null
    and a.published_at is not null
    and a.superseded_at is null
    and not exists (
      select 1
      from public.season_archive_awards aw
      where aw.archive_id = a.id
        and (
          aw.status = 'awaiting-review'
          or not exists (
            select 1
            from public.season_archive_award_recipients r
            where r.archive_id = aw.archive_id
              and r.award_key = aw.award_key
          )
        )
    )
    and (
      select count(*)
      from public.season_archive_awards aw
      where aw.archive_id = a.id
    ) = 14;
$$;


-- Preserve all existing production restrictions.

revoke all on function
  public.season_archive_read(integer)
from public, anon, authenticated, service_role;

revoke all on function
  public.season_archive_list()
from public, anon, authenticated, service_role;

commit;