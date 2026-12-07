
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
  table_oid oid;
begin

  select oid
  into table_oid

  from pg_class

  where oid =
    'public.career_record_snapshots'::regclass

  and relrowsecurity
  and relforcerowsecurity;

  if table_oid is null then
    raise exception
      'Career record row level security is not enabled.';
  end if;

  if exists (

    select 1

    from pg_policies

    where schemaname = 'public'

    and tablename =
      'career_record_snapshots'

  ) then

    raise exception
      'Unexpected career record access policy.';

  end if;

  raise notice
    'PASS: Private row level security enabled';

end;
$$;

do $$
declare
  role_name text;
  privilege_name text;
begin

  foreach role_name in array
    array[
      'anon',
      'authenticated',
      'service_role'
    ]

  loop

    foreach privilege_name in array
      array[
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

        role_name,

        'public.career_record_snapshots',

        privilege_name

      ) then

        raise exception
          'Unexpected table privilege: % %',
          role_name,
          privilege_name;

      end if;

    end loop;

  end loop;

  raise notice
    'PASS: Application roles have no direct table privileges';

end;
$$;

insert into
  public.career_record_snapshots (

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

    authorization_reference
  )

values (

  repeat('a', 64),

  2020,

  2026,

  7,

  500,

  6,

  24,

  100,

  '{"fictionalFixture":true}'::jsonb,

  'yahoo',

  'ISOLATED_CI_FIXTURE_ONLY'
);

do $$
begin

  if not exists (

    select 1

    from public.career_record_snapshots

    where fingerprint = repeat('a', 64)

    and status = 'draft'

    and commissioner_approved = false

    and published_at is null

  ) then

    raise exception
      'New snapshot is not private by default.';

  end if;

  raise notice
    'PASS: New snapshots default to unpublished drafts';

end;
$$;

do $$
begin

  begin

    update public.career_record_snapshots

    set seasons_verified = 6

    where fingerprint = repeat('a', 64);

    raise exception
      'Incomplete season coverage was accepted.';

  exception
    when check_violation then

      raise notice
        'PASS: Incomplete season coverage rejected';

  end;

  begin

    update public.career_record_snapshots

    set coverage_percentage = 99

    where fingerprint = repeat('a', 64);

    raise exception
      'Incomplete matchup coverage was accepted.';

  exception
    when check_violation then

      raise notice
        'PASS: Incomplete matchup coverage rejected';

  end;

  begin

    update public.career_record_snapshots

    set records = '{}'::jsonb

    where fingerprint = repeat('a', 64);

    raise exception
      'Empty records were accepted.';

  exception
    when check_violation then

      raise notice
        'PASS: Empty records rejected';

  end;

  begin

    update public.career_record_snapshots

    set status = 'published'

    where fingerprint = repeat('a', 64);

    raise exception
      'Unapproved publication was accepted.';

  exception
    when check_violation then

      raise notice
        'PASS: Unapproved publication rejected';

  end;

end;
$$;

do $$
begin

  begin

    insert into
      public.career_record_snapshots (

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

        authorization_reference
      )

    select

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

      authorization_reference

    from public.career_record_snapshots

    where fingerprint = repeat('a', 64);

    raise exception
      'Duplicate fingerprint was accepted.';

  exception
    when unique_violation then

      raise notice
        'PASS: Duplicate fingerprint rejected';

  end;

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
      'Test records were not cleaned up.';

  end if;

  raise notice
    'PASS: Isolated test database remains empty';

end;
$$;
