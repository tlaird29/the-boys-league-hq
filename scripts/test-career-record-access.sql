
\set ON_ERROR_STOP on

begin;

do $$
begin

  if current_database() <>
    'career_records_ci'
  then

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

      'public.store_career_record_snapshot(jsonb,text,text)',

      'EXECUTE'

    ) then

      raise exception
        'Unexpected writer access: %',
        role_name;

    end if;

    if has_function_privilege(

      role_name,

      'public.read_published_career_record_snapshot()',

      'EXECUTE'

    ) then

      raise exception
        'Unexpected reader access: %',
        role_name;

    end if;

  end loop;

  raise notice
    'PASS: Production application access remains disabled';

end;
$$;

do $$
declare

  payload jsonb;

  first_id uuid;

  repeated_id uuid;

  published_snapshot jsonb;

begin

  payload := jsonb_build_object(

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
        'fictionalFixture',
        true
      )
  );

  first_id :=

    public.store_career_record_snapshot(

      payload,

      repeat('a', 64),

      'ISOLATED_CI_FIXTURE_ONLY'
    );

  if first_id is null then

    raise exception
      'Snapshot creation failed.';

  end if;

  raise notice
    'PASS: Snapshot stored as private draft';

  repeated_id :=

    public.store_career_record_snapshot(

      payload,

      repeat('a', 64),

      'ISOLATED_CI_FIXTURE_ONLY'
    );

  if repeated_id is distinct from first_id then

    raise exception
      'Duplicate snapshot returned a different identifier.';

  end if;

  if (

    select count(*)

    from public.career_record_snapshots

  ) <> 1 then

    raise exception
      'Duplicate snapshot created additional rows.';

  end if;

  raise notice
    'PASS: Identical snapshot writes are idempotent';

  begin

    perform
      public.store_career_record_snapshot(

        jsonb_set(

          payload,

          '{matchupsVerified}',

          '505'::jsonb
        ),

        repeat('a', 64),

        'ISOLATED_CI_FIXTURE_ONLY'
      );

    raise exception
      'Conflicting snapshot was accepted.';

  exception

    when raise_exception then

      if sqlerrm <>
        'Fingerprint conflicts with existing snapshot evidence.'
      then

        raise;

      end if;

      raise notice
        'PASS: Conflicting fingerprint rejected';

  end;

  published_snapshot :=

    public.read_published_career_record_snapshot();

  if published_snapshot is not null then

    raise exception
      'Draft snapshot exposed by published reader.';

  end if;

  raise notice
    'PASS: Unpublished records remain hidden';

  -- Simulate publication only inside
  -- the isolated database transaction.
  -- This is not a production approval function.

  update public.career_record_snapshots

  set

    status = 'published',

    commissioner_approved = true,

    verified_at = now(),

    published_at = now()

  where id = first_id;

  published_snapshot :=

    public.read_published_career_record_snapshot();

  if published_snapshot is null then

    raise exception
      'Published snapshot could not be retrieved.';

  end if;

  if published_snapshot->>'throughSeason'
    is distinct from '2026'
  then

    raise exception
      'Published snapshot season mismatch.';

  end if;

  if published_snapshot ? 'authorization_reference'

    or published_snapshot ? 'authorizationReference'

  then

    raise exception
      'Internal authorization evidence exposed.';

  end if;

  raise notice
    'PASS: Published reader excludes internal authorization reference';

  update public.career_record_snapshots

  set

    status = 'superseded',

    superseded_at = now()

  where id = first_id;

  if public.read_published_career_record_snapshot()
    is not null
  then

    raise exception
      'Superseded snapshot exposed.';

  end if;

  raise notice
    'PASS: Superseded snapshots excluded';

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
      'Test records remain in database.';

  end if;

  raise notice
    'PASS: All fictional records cleaned up';

end;
$$;
