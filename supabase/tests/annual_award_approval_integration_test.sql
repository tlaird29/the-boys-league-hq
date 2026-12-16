begin;

do $$
declare

  v_role text;

  v_function text;

  v_functions text[] := array[
    'public.register_annual_award_review(text,uuid,text,integer,text,text,jsonb)',

    'public.get_registered_annual_award_review(integer,text,text)',

    'public.approve_registered_annual_awards(integer,text,text,text)'
  ];

begin

  foreach v_function in array
    v_functions
  loop

    foreach v_role in array
      array['anon', 'authenticated']
    loop

      if has_function_privilege(
        v_role,
        v_function,
        'EXECUTE'
      ) then

        raise exception
          'Unauthorized award function access: % %',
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
        'Missing service access: %',
        v_function;

    end if;

  end loop;

  if
    has_table_privilege(
      'service_role',
      'public.annual_award_editions',
      'INSERT'
    )
    or has_table_privilege(
      'service_role',
      'public.annual_award_editions',
      'UPDATE'
    )
    or has_table_privilege(
      'service_role',
      'public.annual_award_editions',
      'DELETE'
    )
  then

    raise exception
      'Direct award approval bypass remains available.';

  end if;

end;
$$;


do $$
declare

  v_season integer := 2025;

  v_source text := repeat('a', 64);

  v_reference text :=
    'synthetic-annual-award-authorization';

  v_commissioner text :=
    'synthetic-commissioner';

  v_key_one text := repeat('b', 64);

  v_key_two text := repeat('c', 64);

  v_input_one text := repeat('d', 64);

  v_input_two text := repeat('e', 64);

  v_owner_one uuid :=
    '11111111-1111-4111-8111-111111111111';

  v_owner_two uuid :=
    '22222222-2222-4222-8222-222222222222';

  v_awards jsonb;

  v_draft jsonb;

  v_second_draft jsonb;

  v_response jsonb;

  v_review jsonb;

  v_revision_one text;

  v_revision_two text;

  v_result text;

  v_stored
    public.annual_award_editions%rowtype;

begin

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
            'evidence',
              'Synthetic verified evidence.'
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

  if not public.valid_annual_award_review_snapshot(
    v_season,
    v_draft
  ) then

    raise exception
      'Complete synthetic award draft rejected.';

  end if;

  if public.valid_annual_award_review_snapshot(
    v_season,
    jsonb_set(
      v_draft,
      '{awards}',
      '[]'::jsonb
    )
  ) then

    raise exception
      'Incomplete annual award draft accepted.';

  end if;

  v_response :=
    public.register_annual_award_review(
      v_key_one,
      v_owner_one,
      v_input_one,
      v_season,
      v_source,
      v_reference,
      v_draft
    );

  if v_response->>'status'
    is distinct from 'claim-invalid'
  then

    raise exception
      'Registration succeeded without execution claim.';

  end if;

  v_result :=
    public.claim_historical_finale_execution(
      v_key_one,
      v_season,
      'generate-awards',
      v_input_one,
      v_owner_one,
      900
    );

  if v_result is distinct from 'claimed' then

    raise exception
      'Annual award execution claim failed.';

  end if;

  v_response :=
    public.register_annual_award_review(
      v_key_one,
      v_owner_one,
      v_input_one,
      v_season,
      v_source,
      v_reference,
      v_draft
    );

  if v_response->>'status'
    is distinct from 'registered'
  then

    raise exception
      'Initial award registration failed: %',
      v_response;

  end if;

  v_revision_one :=
    v_response->>'approvalRevision';

  if
    v_revision_one is null
    or v_revision_one !~ '^[a-f0-9]{64}$'
  then

    raise exception
      'Invalid annual award approval revision.';

  end if;

  v_review :=
    public.get_registered_annual_award_review(
      v_season,
      v_revision_one,
      v_reference
    );

  if
    v_review is null
    or v_review->>'status'
      is distinct from 'pending'
    or v_review->'review'->'awards'
      is distinct from v_draft->'awards'
  then

    raise exception
      'Exact pending award review unavailable.';

  end if;

  v_response :=
    public.register_annual_award_review(
      v_key_one,
      v_owner_one,
      v_input_one,
      v_season,
      v_source,
      v_reference,
      v_draft
    );

  if v_response->>'status'
    is distinct from 'already-completed'
  then

    raise exception
      'Duplicate award registration not reconciled.';

  end if;

  -- Establish a replacement edition before approval.

  v_second_draft :=
    jsonb_set(
      v_draft,
      '{awards,0,explanation}',
      '"Revised synthetic evidence."'::jsonb
    );

  v_result :=
    public.claim_historical_finale_execution(
      v_key_two,
      v_season,
      'generate-awards',
      v_input_two,
      v_owner_two,
      900
    );

  if v_result is distinct from 'claimed' then

    raise exception
      'Replacement award execution claim failed.';

  end if;

  v_response :=
    public.register_annual_award_review(
      v_key_two,
      v_owner_two,
      v_input_two,
      v_season,
      v_source,
      v_reference,
      v_second_draft
    );

  if v_response->>'status'
    is distinct from 'registered'
  then

    raise exception
      'Replacement award registration failed: %',
      v_response;

  end if;

  v_revision_two :=
    v_response->>'approvalRevision';

  if
    v_revision_two is null
    or v_revision_two = v_revision_one
  then

    raise exception
      'Replacement reused previous approval identity.';

  end if;

  if public.get_registered_annual_award_review(
    v_season,
    v_revision_one,
    v_reference
  ) is not null then

    raise exception
      'Superseded revision remained reviewable.';

  end if;

  v_result :=
    public.approve_registered_annual_awards(
      v_season,
      v_revision_one,
      v_commissioner,
      v_reference
    );

  if v_result is distinct from
    'stale-or-unavailable'
  then

    raise exception
      'Stale award revision was approved.';

  end if;

  v_result :=
    public.approve_registered_annual_awards(
      v_season,
      v_revision_two,
      v_commissioner,
      'incorrect-authorization'
    );

  if v_result is distinct from
    'stale-or-unavailable'
  then

    raise exception
      'Incorrect award authorization was accepted.';

  end if;

  if (
    select count(*)
    from public.commissioner_approval_tasks t
    where t.season = v_season
      and t.category = 'annual-awards'
      and t.status = 'pending'
  ) <> 1 then

    raise exception
      'Duplicate pending approval tasks created.';

  end if;

  v_result :=
    public.approve_registered_annual_awards(
      v_season,
      v_revision_two,
      v_commissioner,
      v_reference
    );

  if v_result is distinct from 'approved' then

    raise exception
      'Commissioner award approval failed: %',
      v_result;

  end if;

  select *
  into v_stored
  from public.annual_award_editions a
  where a.season = v_season
    and a.approval_revision = v_revision_two;

  if
    v_stored.status is distinct from 'approved'
    or v_stored.approved_by
      is distinct from v_commissioner
    or v_stored.approved_at is null
    or v_stored.published_at is not null
    or v_stored.review_payload->>'status'
      is distinct from 'approved'
    or v_stored.review_payload->'publicationEnabled'
      is distinct from 'false'::jsonb
    or v_stored.review_payload->>'revision'
      is distinct from v_stored.revision::text
  then

    raise exception
      'Approved award state was not synchronized.';

  end if;

  -- Confirm award recipients, explanations and all
  -- other content remain exactly as reviewed.

  if exists (
    select 1
    from jsonb_array_elements(
      v_stored.review_snapshot->'awards'
    ) with ordinality
      as original(value, position)

    full join jsonb_array_elements(
      v_stored.review_payload->'awards'
    ) with ordinality
      as approved(value, position)

    on approved.position =
      original.position

    where
      (
        original.value - 'status'
      ) is distinct from (
        approved.value - 'status'
      )

      or approved.value->>'status'
        is distinct from
          case
            when original.value->>'method' =
              'automatic'
            then 'calculated'

            else 'approved'
          end
  ) then

    raise exception
      'Approved award contents differ from reviewed edition.';

  end if;

  if not exists (
    select 1
    from public.commissioner_approval_tasks t
    where t.task_key =
      v_stored.approval_task_key
      and t.status = 'approved'
      and t.approved_by =
        v_commissioner
      and t.approved_at =
        v_stored.approved_at
  ) then

    raise exception
      'Approval queue and award edition differ.';

  end if;

  v_result :=
    public.approve_registered_annual_awards(
      v_season,
      v_revision_two,
      v_commissioner,
      v_reference
    );

  if v_result is distinct from
    'already-approved'
  then

    raise exception
      'Repeated commissioner approval was not reconciled.';

  end if;

  if exists (
    select 1
    from public.annual_award_editions a
    where a.season = v_season
      and (
        a.status = 'published'
        or a.published_at is not null
      )
  ) then

    raise exception
      'Commissioner approval unexpectedly published awards.';

  end if;

  raise notice
    'PASS: Atomic annual award registration.';

  raise notice
    'PASS: Exact revision commissioner approval.';

  raise notice
    'PASS: Automatic award results preserved.';

  raise notice
    'PASS: Stale and duplicate approvals protected.';

  raise notice
    'PASS: No automatic award publication.';

end;
$$;

rollback;