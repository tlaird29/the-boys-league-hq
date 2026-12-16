begin;

do $$
declare
  v_role text;
  v_operation text;
  v_function text;
begin
  foreach v_role in array
    array['anon', 'authenticated', 'service_role']
  loop
    foreach v_operation in array
      array['SELECT', 'INSERT', 'UPDATE', 'DELETE']
    loop
      if has_table_privilege(
        v_role,
        'public.documentary_storage_registry',
        v_operation
      ) then
        raise exception
          'Unexpected registry permission: % %',
          v_role,
          v_operation;
      end if;
    end loop;
  end loop;

  foreach v_function in array
    array[
      'public.get_documentary_final_review(integer,text,text)',
      'public.approve_registered_season_video(integer,integer,text,text,text,text)',
      'public.register_documentary_private_review(text,uuid,text,integer,integer,text,text,text,bigint,numeric,timestamp with time zone,text)'
    ]
  loop
    if has_function_privilege(
      'anon',
      v_function,
      'EXECUTE'
    ) or has_function_privilege(
      'authenticated',
      v_function,
      'EXECUTE'
    ) then
      raise exception
        'Unauthorized function access: %',
        v_function;
    end if;

    if not has_function_privilege(
      'service_role',
      v_function,
      'EXECUTE'
    ) then
      raise exception
        'Missing service permission: %',
        v_function;
    end if;
  end loop;

  if has_function_privilege(
    'service_role',
    'public.register_verified_season_video(integer,integer,text,text,text,numeric,timestamp with time zone,text)',
    'EXECUTE'
  ) then
    raise exception
      'Legacy registration bypass remains available.';
  end if;

  if has_function_privilege(
    'service_role',
    'public.approve_season_video_revision(integer,integer,text,text,text)',
    'EXECUTE'
  ) then
    raise exception
      'Legacy approval bypass remains available.';
  end if;
end;
$$;

do $$
declare
  v_season integer := 2025;

  v_source text := repeat('a', 64);

  v_video_one text := repeat('b', 64);
  v_video_two text := repeat('c', 64);

  v_key_one text := repeat('d', 64);
  v_key_two text := repeat('e', 64);

  v_owner_one uuid :=
    '11111111-1111-4111-8111-111111111111';

  v_owner_two uuid :=
    '22222222-2222-4222-8222-222222222222';

  v_authorization text :=
    'synthetic-ci-authorization';

  v_commissioner text :=
    'synthetic-ci-commissioner';

  v_input_one text := 'synthetic-revision-one';
  v_input_two text := 'synthetic-revision-two';

  v_path_one text;
  v_path_two text;

  v_revision_one text;
  v_revision_two text;

  v_inspected_at timestamptz :=
    now() - interval '1 minute';

  v_result text;
  v_review jsonb;

begin

  v_path_one := format(
    '%s/revision-1/%s.mp4',
    v_season,
    v_video_one
  );

  v_path_two := format(
    '%s/revision-2/%s.mp4',
    v_season,
    v_video_two
  );

  v_result :=
    public.claim_historical_finale_execution(
      v_key_one,
      v_season,
      'produce-documentary',
      v_input_one,
      v_owner_one,
      900
    );

  if v_result is distinct from 'claimed' then
    raise exception
      'Initial execution claim failed: %',
      v_result;
  end if;

  v_result :=
    public.register_documentary_private_review(
      v_key_one,
      v_owner_one,
      v_input_one,
      v_season,
      1,
      v_source,
      v_video_one,
      v_path_one,
      1000000,
      120,
      v_inspected_at,
      v_authorization
    );

  if v_result is distinct from 'registered' then
    raise exception
      'Private review registration failed: %',
      v_result;
  end if;

  v_result :=
    public.register_documentary_private_review(
      v_key_one,
      v_owner_one,
      v_input_one,
      v_season,
      1,
      v_source,
      v_video_one,
      v_path_one,
      1000000,
      120,
      v_inspected_at,
      v_authorization
    );

  if v_result is distinct from 'already-completed' then
    raise exception
      'Registration recovery failed: %',
      v_result;
  end if;

  v_revision_one :=
    public.season_video_approval_revision(
      v_season,
      1,
      v_source,
      v_video_one
    );

  v_review :=
    public.get_documentary_final_review(
      v_season,
      v_revision_one,
      v_authorization
    );

  if
    v_review is null
    or v_review->>'status' is distinct from 'pending'
    or v_review->>'storagePath'
      is distinct from v_path_one
    or v_review->>'videoFingerprint'
      is distinct from v_video_one
  then
    raise exception
      'Pending documentary review unavailable.';
  end if;

  if public.get_documentary_final_review(
    v_season,
    v_revision_one,
    'incorrect-authorization'
  ) is not null then
    raise exception
      'Incorrect authorization accessed private review.';
  end if;

  if public.get_documentary_final_review(
    v_season,
    repeat('0', 64),
    v_authorization
  ) is not null then
    raise exception
      'Incorrect revision accessed private review.';
  end if;

  v_result :=
    public.approve_registered_season_video(
      v_season,
      1,
      v_source,
      v_video_two,
      v_commissioner,
      v_authorization
    );

  if v_result is distinct from 'conflict' then
    raise exception
      'Mismatched video approval was not rejected.';
  end if;

  v_result :=
    public.approve_registered_season_video(
      v_season,
      1,
      v_source,
      v_video_one,
      v_commissioner,
      v_authorization
    );

  if v_result is distinct from 'approved' then
    raise exception
      'Commissioner approval failed: %',
      v_result;
  end if;

  v_review :=
    public.get_documentary_final_review(
      v_season,
      v_revision_one,
      v_authorization
    );

  if
    v_review is null
    or v_review->>'status' is distinct from 'approved'
  then
    raise exception
      'Approved review state was not synchronized.';
  end if;

  if not exists (
    select 1
    from public.documentary_storage_registry s
    where s.season = v_season
      and s.revision = 1
      and s.status = 'approved'
      and s.final_approval_fingerprint = v_video_one
      and s.publication_authorized = false
      and s.published_at is null
  ) then
    raise exception
      'Approval did not preserve private storage.';
  end if;

  if not exists (
    select 1
    from public.commissioner_approval_tasks t
    where t.season = v_season
      and t.category = 'season-video'
      and t.revision = v_revision_one
      and t.status = 'approved'
      and t.approved_by = v_commissioner
  ) then
    raise exception
      'Commissioner queue was not synchronized.';
  end if;

  v_result :=
    public.approve_registered_season_video(
      v_season,
      1,
      v_source,
      v_video_one,
      v_commissioner,
      v_authorization
    );

  if v_result is distinct from 'already-approved' then
    raise exception
      'Repeated approval was not idempotent.';
  end if;

  v_result :=
    public.claim_historical_finale_execution(
      v_key_two,
      v_season,
      'produce-documentary',
      v_input_two,
      v_owner_two,
      900
    );

  if v_result is distinct from 'claimed' then
    raise exception
      'Replacement execution claim failed: %',
      v_result;
  end if;

  v_result :=
    public.register_documentary_private_review(
      v_key_two,
      v_owner_two,
      v_input_two,
      v_season,
      2,
      v_source,
      v_video_two,
      v_path_two,
      1000000,
      120,
      v_inspected_at,
      v_authorization
    );

  if v_result is distinct from 'registered' then
    raise exception
      'Replacement registration failed: %',
      v_result;
  end if;

  v_revision_two :=
    public.season_video_approval_revision(
      v_season,
      2,
      v_source,
      v_video_two
    );

  if public.get_documentary_final_review(
    v_season,
    v_revision_one,
    v_authorization
  ) is not null then
    raise exception
      'Obsolete documentary remained reviewable.';
  end if;

  v_result :=
    public.approve_registered_season_video(
      v_season,
      1,
      v_source,
      v_video_one,
      v_commissioner,
      v_authorization
    );

  if v_result is distinct from 'stale' then
    raise exception
      'Obsolete documentary approval was not rejected.';
  end if;

  v_review :=
    public.get_documentary_final_review(
      v_season,
      v_revision_two,
      v_authorization
    );

  if
    v_review is null
    or v_review->>'status' is distinct from 'pending'
  then
    raise exception
      'Previous approval carried to new revision.';
  end if;

  if exists (
    select 1
    from public.documentary_storage_registry s
    where s.season = v_season
      and (
        s.publication_authorized = true
        or s.published_at is not null
        or s.status = 'published'
      )
  ) then
    raise exception
      'Unexpected documentary publication.';
  end if;

  raise notice
    'PASS: Atomic documentary registration.';

  raise notice
    'PASS: Revision-specific commissioner approval.';

  raise notice
    'PASS: Private storage remains unpublished.';

  raise notice
    'PASS: Duplicate and stale approvals rejected.';

end;
$$;

rollback;