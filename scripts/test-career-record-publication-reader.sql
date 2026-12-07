
\set ON_ERROR_STOP on

begin;

do $$
begin

  if current_database() <> 'career_records_ci' then
    raise exception
      'Only the isolated career record test database is permitted.';
  end if;

end;
$$;

do $$
declare

  role_name text;

begin

  foreach role_name in array
    array[
      'anon',
      'authenticated',
      'service_role'
    ]

  loop

    if has_function_privilege(
      role_name,
      'public.read_verified_career_record_publication()',
      'EXECUTE'
    ) then

      raise exception
        'Unauthorized publication reader access: %',
        role_name;

    end if;

  end loop;

  raise notice
    'PASS: Private publication reader permissions';

end;
$$;

do $$
declare

  fixture jsonb;
  snapshot_id uuid;
  response jsonb;

begin

  if public.read_verified_career_record_publication()
    is not null
  then

    raise exception
      'Unexpected existing publication.';

  end if;

  fixture := jsonb_build_object(

    'schemaVersion', 1,

    'startSeason', 2020,

    'throughSeason', 2026,

    'seasonsVerified', 7,

    'matchupsVerified', 500,

    'completedChampionships', 6,

    'excludedConsolationMatchups', 24,

    'coveragePercentage', 100,

    'records',
      jsonb_build_object(
        'fictionalFixture', true
      )
  );

  snapshot_id :=
    public.store_career_record_snapshot(

      fixture,

      repeat('b', 64),

      'ISOLATED_CI_PUBLICATION_FIXTURE'
    );

  if snapshot_id is null then

    raise exception
      'Fictional snapshot creation failed.';

  end if;

  if public.read_verified_career_record_publication()
    is not null
  then

    raise exception
      'Draft snapshot exposed.';

  end if;

  raise notice
    'PASS: Draft snapshot remains private';

  -- Simulated publication within an isolated
  -- database transaction only.

  update public.career_record_snapshots

  set

    status = 'published',

    commissioner_approved = true,

    verified_at = now(),

    published_at = now()

  where id = snapshot_id;

  response :=
    public.read_verified_career_record_publication();

  if response is null then

    raise exception
      'Approved publication could not be retrieved.';

  end if;

  if response->'payload'
    is distinct from fixture
  then

    raise exception
      'Publication payload mismatch.';

  end if;

  if response->>'fingerprint'
    is distinct from repeat('b', 64)
  then

    raise exception
      'Publication fingerprint mismatch.';

  end if;

  if response->>'source'
    is distinct from 'yahoo'
  then

    raise exception
      'Publication source mismatch.';

  end if;

  if response->>'status'
    is distinct from 'published'
  then

    raise exception
      'Publication status mismatch.';

  end if;

  if response->>'commissionerApproved'
    is distinct from 'true'
  then

    raise exception
      'Commissioner approval mismatch.';

  end if;

  if response->>'authorizationReference'
    is distinct from
      'ISOLATED_CI_PUBLICATION_FIXTURE'
  then

    raise exception
      'Internal authorization evidence mismatch.';

  end if;

  if response->>'verifiedAt' is null
    or response->>'publishedAt' is null
  then

    raise exception
      'Publication timestamps missing.';

  end if;

  if (response->>'revision')::bigint <= 0 then

    raise exception
      'Invalid publication revision.';

  end if;

  raise notice
    'PASS: Approved publication metadata';

  raise notice
    'PASS: Exact historical payload retrieval';

  if public.read_published_career_record_snapshot()
    ? 'authorizationReference'
  then

    raise exception
      'Internal authorization evidence exposed.';

  end if;

  raise notice
    'PASS: Public-facing payload excludes authorization evidence';

  update public.career_record_snapshots

  set

    status = 'superseded',

    superseded_at = now()

  where id = snapshot_id;

  if public.read_verified_career_record_publication()
    is not null
  then

    raise exception
      'Superseded publication exposed.';

  end if;

  raise notice
    'PASS: Superseded publication excluded';

end;
$$;

rollback;

do $$
begin

  if exists (

    select 1
    from public.career_record_snapshots

  ) then

    raise exception
      'Fictional records remain in database.';

  end if;

  raise notice
    'PASS: All fictional publication records removed';

end;
$$;
