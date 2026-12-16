begin;

do $$
declare
  v_role text;
  v_function text;
begin

  foreach v_function in array array[
    'public.publish_registered_annual_awards(integer,text,text,text)',
    'public.publish_registered_season_documentary(integer,text,text,text,text,text,text)'
  ]
  loop

    foreach v_role in array array[
      'anon',
      'authenticated'
    ]
    loop

      if has_function_privilege(
        v_role,
        v_function,
        'EXECUTE'
      ) then
        raise exception
          'Unauthorized publication access: % %',
          v_role,
          v_function;
      end if;

    end loop;

    if not has_function_privilege(
      'service_role',
      v_function,
      'EXECUTE'
    ) then
      raise exception
        'Missing service publication permission: %',
        v_function;
    end if;

  end loop;

  if has_table_privilege(
    'service_role',
    'public.annual_award_editions',
    'UPDATE'
  ) then
    raise exception
      'Direct annual award publication bypass exists.';
  end if;

  if has_table_privilege(
    'service_role',
    'public.documentary_storage_registry',
    'UPDATE'
  ) then
    raise exception
      'Direct documentary publication bypass exists.';
  end if;

  if has_table_privilege(
    'service_role',
    'public.season_video_reviews',
    'UPDATE'
  ) then
    raise exception
      'Direct documentary review bypass exists.';
  end if;

end;
$$;


do $$
declare

  v_season integer := 2025;

  v_commissioner text :=
    'synthetic-commissioner';

  v_award_reference text :=
    'synthetic-award-authorization';

  v_video_reference text :=
    'synthetic-video-authorization';

  v_archive_reference text :=
    'synthetic-archive-authorization';

  v_source text := repeat('a', 64);

  v_video text := repeat('b', 64);

  v_award_key text := repeat('c', 64);

  v_video_key text := repeat('d', 64);

  v_award_input text := repeat('e', 64);

  v_video_input text := repeat('f', 64);

  v_award_owner uuid :=
    '11111111-1111-4111-8111-111111111111';

  v_video_owner uuid :=
    '22222222-2222-4222-8222-222222222222';

  v_awards jsonb;

  v_draft jsonb;

  v_registration jsonb;

  v_award_revision text;

  v_video_revision text;

  v_video_path text;

  v_result text;

  v_approved_awards jsonb;

begin

  -- All fixtures are synthetic and rolled back.
  -- No provider data or external services are used.

  with definitions(id, method) as (
    values
      ('champion', 'automatic'),
      ('goat-of-year', 'automatic'),
      ('highest-scoring-team', 'automatic'),
      ('performance-of-year', 'automatic'),
      ('bum-of-year', 'automatic'),
      ('worst-weekly-score', 'automatic'),
      ('last-place', 'automatic'),
      ('manager-of-year', 'review'),
      ('league-mvp', 'review'),
      ('draft-steal', 'review'),
      ('trade-of-year', 'review'),
      ('collapse', 'review'),
      ('draft-disaster', 'review'),
      ('trade-robbery', 'review')
  )
  select jsonb_agg(
    jsonb_build_object(
      'season', v_season,
      'id', d.id,
      'name', d.id,
      'method', d.method,
      'status',
        case
          when d.method = 'automatic'
          then 'calculated'
          else 'awaiting-review'
        end,
      'explanation',
        'Synthetic award evidence.',
      'recipients',
        jsonb_build_array(
          jsonb_build_object(
            'managerId', 'manager-one',
            'managerName', 'Synthetic Manager',
            'teamName', 'Synthetic Team',
            'evidence', 'Synthetic verified evidence.'
          )
        )
    )
    order by d.id
  )
  into v_awards
  from definitions d;

  v_draft :=
    jsonb_build_object(
      'season', v_season,
      'revision', 1,
      'status', 'awaiting-review',
      'awards', v_awards,
      'eligibleManagerIds',
        jsonb_build_array(
          'manager-one',
          'manager-two'
        ),
      'issues', '[]'::jsonb,
      'approvedAt', null,
      'approvedBy', null,
      'publicationEnabled', false
    );

  v_result :=
    public.claim_historical_finale_execution(
      v_award_key,
      v_season,
      'generate-awards',
      v_award_input,
      v_award_owner,
      900
    );

  if v_result is distinct from 'claimed' then
    raise exception
      'Award execution claim failed: %',
      v_result;
  end if;

  v_registration :=
    public.register_annual_award_review(
      v_award_key,
      v_award_owner,
      v_award_input,
      v_season,
      v_source,
      v_award_reference,
      v_draft
    );

  if v_registration->>'status'
    is distinct from 'registered'
  then
    raise exception
      'Award registration failed: %',
      v_registration;
  end if;

  v_award_revision :=
    v_registration->>'approvalRevision';

  v_result :=
    public.publish_registered_annual_awards(
      v_season,
      v_award_revision,
      v_commissioner,
      v_award_reference
    );

  if v_result is distinct from 'approval-required'
  then
    raise exception
      'Unapproved awards were accepted: %',
      v_result;
  end if;

  v_result :=
    public.approve_registered_annual_awards(
      v_season,
      v_award_revision,
      v_commissioner,
      v_award_reference
    );

  if v_result is distinct from 'approved' then
    raise exception
      'Award approval failed: %',
      v_result;
  end if;

  select review_payload
  into v_approved_awards
  from public.annual_award_editions
  where season = v_season
    and approval_revision = v_award_revision;

  v_result :=
    public.publish_registered_annual_awards(
      v_season,
      v_award_revision,
      'incorrect-commissioner',
      v_award_reference
    );

  if v_result is distinct from 'approval-required'
  then
    raise exception
      'Incorrect commissioner accepted: %',
      v_result;
  end if;

  v_result :=
    public.publish_registered_annual_awards(
      v_season,
      v_award_revision,
      v_commissioner,
      'incorrect-authorization'
    );

  if v_result is distinct from 'unavailable' then
    raise exception
      'Incorrect authorization accepted: %',
      v_result;
  end if;

  v_result :=
    public.publish_registered_annual_awards(
      v_season,
      v_award_revision,
      v_commissioner,
      v_award_reference
    );

  if v_result is distinct from 'published' then
    raise exception
      'Approved award publication failed: %',
      v_result;
  end if;

  if not exists (
    select 1
    from public.annual_award_editions a
    join public.commissioner_approval_tasks t
      on t.task_key = a.approval_task_key
    where a.season = v_season
      and a.approval_revision = v_award_revision
      and a.status = 'published'
      and a.review_payload = v_approved_awards
      and a.published_at is not null
      and t.status = 'published'
  ) then
    raise exception
      'Approved award content or queue state changed.';
  end if;

  v_result :=
    public.publish_registered_annual_awards(
      v_season,
      v_award_revision,
      v_commissioner,
      v_award_reference
    );

  if v_result is distinct from 'already-published'
  then
    raise exception
      'Award publication is not idempotent.';
  end if;


  -- Register a documentary in private storage.

  v_video_path :=
    format(
      '%s/revision-1/%s.mp4',
      v_season,
      v_video
    );

  v_result :=
    public.claim_historical_finale_execution(
      v_video_key,
      v_season,
      'produce-documentary',
      v_video_input,
      v_video_owner,
      900
    );

  if v_result is distinct from 'claimed' then
    raise exception
      'Documentary execution claim failed: %',
      v_result;
  end if;

  v_result :=
    public.register_documentary_private_review(
      v_video_key,
      v_video_owner,
      v_video_input,
      v_season,
      1,
      v_source,
      v_video,
      v_video_path,
      1000000,
      120,
      now() - interval '1 minute',
      v_video_reference
    );

  if v_result is distinct from 'registered' then
    raise exception
      'Documentary registration failed: %',
      v_result;
  end if;

  v_video_revision :=
    public.season_video_approval_revision(
      v_season,
      1,
      v_source,
      v_video
    );

  v_result :=
    public.publish_registered_season_documentary(
      v_season,
      v_video_revision,
      v_video,
      v_commissioner,
      v_video_reference,
      v_award_reference,
      v_archive_reference
    );

  if v_result is distinct from 'approval-required'
  then
    raise exception
      'Unapproved documentary was accepted.';
  end if;

  v_result :=
    public.approve_registered_season_video(
      v_season,
      1,
      v_source,
      v_video,
      v_commissioner,
      v_video_reference
    );

  if v_result is distinct from 'approved' then
    raise exception
      'Documentary approval failed: %',
      v_result;
  end if;

  v_result :=
    public.publish_registered_season_documentary(
      v_season,
      v_video_revision,
      v_video,
      v_commissioner,
      v_video_reference,
      v_award_reference,
      v_archive_reference
    );

  if v_result is distinct from 'awaiting-archive'
  then
    raise exception
      'Documentary bypassed archive requirement: %',
      v_result;
  end if;

  -- Synthetic published archive fixture.
  -- Full archive writer validation is covered by
  -- the existing season archive regression suites.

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
    v_season,
    1,
    '1.0.0',
    v_source,
    'published',
    true,
    true,
    true,
    true,
    true,
    true,
    v_archive_reference,
    true,
    1,
    14,
    17,
    10,
    70,
    7,
    77,
    now(),
    now()
  );

  v_result :=
    public.publish_registered_season_documentary(
      v_season,
      v_video_revision,
      repeat('0', 64),
      v_commissioner,
      v_video_reference,
      v_award_reference,
      v_archive_reference
    );

  if v_result is distinct from 'unavailable' then
    raise exception
      'Incorrect video fingerprint accepted.';
  end if;

  v_result :=
    public.publish_registered_season_documentary(
      v_season,
      v_video_revision,
      v_video,
      v_commissioner,
      v_video_reference,
      'incorrect-award-reference',
      v_archive_reference
    );

  if v_result is distinct from 'awaiting-awards'
  then
    raise exception
      'Incorrect award reference accepted.';
  end if;

  v_result :=
    public.publish_registered_season_documentary(
      v_season,
      v_video_revision,
      v_video,
      v_commissioner,
      v_video_reference,
      v_award_reference,
      'incorrect-archive-reference'
    );

  if v_result is distinct from 'awaiting-archive'
  then
    raise exception
      'Incorrect archive reference accepted.';
  end if;

  v_result :=
    public.publish_registered_season_documentary(
      v_season,
      v_video_revision,
      v_video,
      v_commissioner,
      v_video_reference,
      v_award_reference,
      v_archive_reference
    );

  if v_result is distinct from 'published' then
    raise exception
      'Documentary publication failed: %',
      v_result;
  end if;

  if not exists (
    select 1
    from public.documentary_storage_registry s
    join public.season_video_reviews v
      on v.season = s.season
      and v.revision = s.revision
    join public.commissioner_approval_tasks t
      on t.task_key = v.approval_task_key
    where s.season = v_season
      and s.status = 'published'
      and s.publication_authorized = true
      and s.media_verified = true
      and s.video_fingerprint = v_video
      and s.final_approval_fingerprint = v_video
      and s.object_path = v_video_path
      and s.published_at = v.published_at
      and t.status = 'published'
  ) then
    raise exception
      'Documentary publication state is inconsistent.';
  end if;

  v_result :=
    public.publish_registered_season_documentary(
      v_season,
      v_video_revision,
      v_video,
      v_commissioner,
      v_video_reference,
      v_award_reference,
      v_archive_reference
    );

  if v_result is distinct from 'already-published'
  then
    raise exception
      'Documentary publication is not idempotent.';
  end if;

  raise notice
    'PASS: Exact approved annual award publication.';

  raise notice
    'PASS: Award recipients and evidence preserved.';

  raise notice
    'PASS: Documentary approval and archive requirements.';

  raise notice
    'PASS: Video fingerprint and authorization verification.';

  raise notice
    'PASS: Synchronized publication states.';

  raise notice
    'PASS: Duplicate publication protections.';

end;
$$;

rollback;