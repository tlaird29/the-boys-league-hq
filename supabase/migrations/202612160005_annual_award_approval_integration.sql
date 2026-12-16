begin;

alter table public.annual_award_editions
  add column if not exists source_fingerprint text,
  add column if not exists approval_revision text,
  add column if not exists review_snapshot jsonb,
  add column if not exists approval_task_key text
    references public.commissioner_approval_tasks(task_key);

create unique index if not exists
  annual_award_approval_task_identity
on public.annual_award_editions(approval_task_key)
where approval_task_key is not null;

create unique index if not exists
  annual_award_approval_revision_identity
on public.annual_award_editions(approval_revision)
where approval_revision is not null;


-- Validate the complete proposed award edition.
-- Reviewed awards remain pending until commissioner
-- approval has actually been recorded.

create or replace function
public.valid_annual_award_review_snapshot(
  p_season integer,
  p_review jsonb
)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog, public
as $$
declare
  v_award jsonb;
  v_recipient jsonb;
  v_id text;
  v_expected_method text;

  v_seen text[] := array[]::text[];

  v_automatic_ids text[] := array[
    'champion',
    'goat-of-year',
    'highest-scoring-team',
    'performance-of-year',
    'bum-of-year',
    'worst-weekly-score',
    'last-place'
  ];

  v_review_ids text[] := array[
    'manager-of-year',
    'league-mvp',
    'draft-steal',
    'trade-of-year',
    'collapse',
    'draft-disaster',
    'trade-robbery'
  ];

begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or jsonb_typeof(p_review)
      is distinct from 'object'
    or p_review->>'season'
      is distinct from p_season::text
    or p_review->>'status'
      is distinct from 'awaiting-review'
    or p_review->'publicationEnabled'
      is distinct from 'false'::jsonb
    or p_review->'approvedBy'
      is distinct from 'null'::jsonb
    or p_review->'approvedAt'
      is distinct from 'null'::jsonb
    or p_review->'issues'
      is distinct from '[]'::jsonb
    or jsonb_typeof(p_review->'awards')
      is distinct from 'array'
    or jsonb_typeof(p_review->'eligibleManagerIds')
      is distinct from 'array'
  then
    return false;
  end if;

  if
    jsonb_array_length(p_review->'awards') <> 14
    or jsonb_array_length(
      p_review->'eligibleManagerIds'
    ) < 2
  then
    return false;
  end if;

  for v_award in
    select value
    from jsonb_array_elements(
      p_review->'awards'
    )
  loop

    v_id := v_award->>'id';

    if
      v_id is null
      or v_id = any(v_seen)
      or v_award->>'season'
        is distinct from p_season::text
      or nullif(
        trim(v_award->>'name'), ''
      ) is null
      or nullif(
        trim(v_award->>'explanation'), ''
      ) is null
    then
      return false;
    end if;

    if v_id = any(v_automatic_ids) then
      v_expected_method := 'automatic';

      if v_award->>'status'
        is distinct from 'calculated'
      then
        return false;
      end if;

    elsif v_id = any(v_review_ids) then
      v_expected_method := 'review';

      if v_award->>'status'
        is distinct from 'awaiting-review'
      then
        return false;
      end if;

    else
      return false;
    end if;

    if
      v_award->>'method'
        is distinct from v_expected_method
      or jsonb_typeof(v_award->'recipients')
        is distinct from 'array'
    then
      return false;
    end if;

    if jsonb_array_length(
      v_award->'recipients'
    ) = 0 then
      return false;
    end if;

    if
      v_id = 'champion'
      and jsonb_array_length(
        v_award->'recipients'
      ) <> 1
    then
      return false;
    end if;

    for v_recipient in
      select value
      from jsonb_array_elements(
        v_award->'recipients'
      )
    loop

      if
        nullif(
          trim(v_recipient->>'managerId'), ''
        ) is null
        or not (
          (p_review->'eligibleManagerIds')
          ? (v_recipient->>'managerId')
        )
        or nullif(
          trim(v_recipient->>'managerName'), ''
        ) is null
        or nullif(
          trim(v_recipient->>'teamName'), ''
        ) is null
        or nullif(
          trim(v_recipient->>'evidence'), ''
        ) is null
      then
        return false;
      end if;

    end loop;

    if exists (
      select 1
      from jsonb_array_elements(
        v_award->'recipients'
      ) as r(recipient)
      group by
        r.recipient->>'managerId',
        coalesce(r.recipient->>'playerName', '')
      having count(*) > 1
    ) then
      return false;
    end if;

    v_seen := array_append(
      v_seen,
      v_id
    );

  end loop;

  return cardinality(v_seen) = 14;

end;
$$;


create or replace function
public.register_annual_award_review(
  p_execution_key text,
  p_owner_token uuid,
  p_input_revision text,
  p_season integer,
  p_source_fingerprint text,
  p_authorization_reference text,
  p_review jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare

  v_execution
    public.historical_finale_executions%rowtype;

  v_existing
    public.annual_award_editions%rowtype;

  v_revision integer;
  v_snapshot jsonb;
  v_approval_revision text;
  v_task_key text;

begin

  if
    p_execution_key is null
    or p_execution_key !~ '^[a-f0-9]{64}$'
    or p_owner_token is null
    or p_source_fingerprint is null
    or p_source_fingerprint !~ '^[a-f0-9]{64}$'
    or p_input_revision is null
    or p_input_revision !~ '^[a-f0-9]{64}$'
    or nullif(
      trim(p_authorization_reference), ''
    ) is null
    or length(p_authorization_reference) > 500
    or not public.valid_annual_award_review_snapshot(
      p_season,
      p_review
    )
    or pg_column_size(p_review) > 1048576
  then
    return jsonb_build_object(
      'status', 'invalid'
    );
  end if;

  perform pg_advisory_xact_lock(
    16122025,
    p_season
  );

  select *
  into v_execution
  from public.historical_finale_executions e
  where e.execution_key = p_execution_key
    and e.owner_token = p_owner_token
    and e.season = p_season
    and e.action = 'generate-awards'
    and e.input_revision = p_input_revision
  for update;

  if not found then
    return jsonb_build_object(
      'status', 'claim-invalid'
    );
  end if;

  if v_execution.status = 'completed' then

    select *
    into v_existing
    from public.annual_award_editions a
    where a.season = p_season
      and a.approval_revision =
        v_execution.result_reference
      and a.source_fingerprint =
        p_source_fingerprint
      and a.authorization_reference =
        p_authorization_reference
      and (
        a.review_snapshot - 'revision'
      ) = (
        p_review - 'revision'
      );

    if found then
      return jsonb_build_object(
        'status', 'already-completed',
        'season', p_season,
        'revision', v_existing.revision,
        'approvalRevision',
          v_existing.approval_revision
      );
    end if;

    return jsonb_build_object(
      'status', 'conflict'
    );

  end if;

  if
    v_execution.status <> 'running'
    or v_execution.lease_expires_at is null
    or v_execution.lease_expires_at <= now()
  then
    return jsonb_build_object(
      'status', 'reconciliation-required'
    );
  end if;

  -- An approved season cannot silently acquire
  -- a replacement award edition.

  if exists (
    select 1
    from public.annual_award_editions a
    where a.season = p_season
      and a.status in ('approved', 'published')
  ) then
    return jsonb_build_object(
      'status', 'already-approved'
    );
  end if;

  select coalesce(max(a.revision), 0) + 1
  into v_revision
  from public.annual_award_editions a
  where a.season = p_season;

  v_snapshot :=
    jsonb_set(
      p_review,
      '{revision}',
      to_jsonb(v_revision),
      true
    );

  v_approval_revision :=
    encode(
      sha256(
        convert_to(
          jsonb_build_array(
            p_season,
            v_revision,
            p_source_fingerprint,
            v_snapshot
          )::text,
          'UTF8'
        )
      ),
      'hex'
    );

  v_task_key :=
    encode(
      sha256(
        convert_to(
          format(
            '["annual-awards",%s,null,"%s"]',
            p_season,
            v_approval_revision
          ),
          'UTF8'
        )
      ),
      'hex'
    );

  update public.commissioner_approval_tasks t
  set status = 'superseded'
  where t.season = p_season
    and t.category = 'annual-awards'
    and t.status = 'pending';

  update public.annual_award_editions a
  set status = 'superseded'
  where a.season = p_season
    and a.status = 'awaiting-review';

  insert into public.commissioner_approval_tasks (
    task_key,
    category,
    season,
    week,
    revision,
    verified,
    status,
    ready_at
  )
  values (
    v_task_key,
    'annual-awards',
    p_season,
    null,
    v_approval_revision,
    true,
    'pending',
    now()
  );

  insert into public.annual_award_editions (
    season,
    revision,
    status,
    source,
    authorization_reference,
    historical_coverage_verified,
    season_complete,
    review_payload,
    source_fingerprint,
    approval_revision,
    review_snapshot,
    approval_task_key
  )
  values (
    p_season,
    v_revision,
    'awaiting-review',
    'yahoo',
    p_authorization_reference,
    true,
    true,
    v_snapshot,
    p_source_fingerprint,
    v_approval_revision,
    v_snapshot,
    v_task_key
  );

  if not public.finish_historical_finale_execution(
    p_execution_key,
    p_owner_token,
    'completed',
    v_approval_revision,
    null
  ) then
    raise exception
      'Annual award registration could not be confirmed.';
  end if;

  return jsonb_build_object(
    'status', 'registered',
    'season', p_season,
    'revision', v_revision,
    'approvalRevision', v_approval_revision
  );

end;
$$;


create or replace function
public.get_registered_annual_award_review(
  p_season integer,
  p_approval_revision text,
  p_authorization_reference text
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$

  select jsonb_build_object(
    'season', a.season,
    'revision', a.revision,
    'approvalRevision', a.approval_revision,
    'sourceFingerprint', a.source_fingerprint,
    'status', t.status,
    'review', a.review_snapshot,
    'approvedAt', a.approved_at
  )

  from public.annual_award_editions a

  join public.commissioner_approval_tasks t
    on t.task_key = a.approval_task_key

  where a.season = p_season

    and a.approval_revision =
      p_approval_revision

    and a.authorization_reference =
      p_authorization_reference

    and a.source = 'yahoo'

    and a.season_complete = true

    and a.historical_coverage_verified = true

    and a.published_at is null

    and t.category = 'annual-awards'

    and t.season = a.season

    and t.week is null

    and t.revision = a.approval_revision

    and t.verified = true

    and t.ready_at <= now()

    and public.valid_annual_award_review_snapshot(
      a.season,
      a.review_snapshot
    )

    and a.approval_revision =
      encode(
        sha256(
          convert_to(
            jsonb_build_array(
              a.season,
              a.revision,
              a.source_fingerprint,
              a.review_snapshot
            )::text,
            'UTF8'
          )
        ),
        'hex'
      )

    and (
      (
        a.status = 'awaiting-review'
        and t.status = 'pending'
        and a.approved_at is null
        and a.approved_by is null
      )
      or (
        a.status = 'approved'
        and t.status = 'approved'
        and a.approved_at = t.approved_at
        and a.approved_by = t.approved_by
      )
    )

    and not exists (
      select 1
      from public.annual_award_editions newer
      where newer.season = a.season
        and newer.revision > a.revision
    )

  limit 1;

$$;


create or replace function
public.approve_registered_annual_awards(
  p_season integer,
  p_approval_revision text,
  p_commissioner_id text,
  p_authorization_reference text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare

  v_review jsonb;
  v_approved_awards jsonb;
  v_approved_payload jsonb;
  v_approved_at timestamptz := now();
  v_edition public.annual_award_editions%rowtype;
  v_affected integer;

begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or p_approval_revision is null
    or p_approval_revision !~ '^[a-f0-9]{64}$'
    or nullif(
      trim(p_commissioner_id), ''
    ) is null
    or length(p_commissioner_id) > 200
    or nullif(
      trim(p_authorization_reference), ''
    ) is null
  then
    return 'invalid';
  end if;

  perform pg_advisory_xact_lock(
    16122025,
    p_season
  );

  v_review :=
    public.get_registered_annual_award_review(
      p_season,
      p_approval_revision,
      p_authorization_reference
    );

  if v_review is null then
    return 'stale-or-unavailable';
  end if;

  select *
  into v_edition
  from public.annual_award_editions a
  where a.season = p_season
    and a.approval_revision =
      p_approval_revision
  for update;

  if not found then
    return 'stale-or-unavailable';
  end if;

  if v_edition.status = 'approved' then

    if v_edition.approved_by =
      p_commissioner_id
    then
      return 'already-approved';
    end if;

    return 'conflict';

  end if;

  if v_edition.status <> 'awaiting-review' then
    return 'conflict';
  end if;

  -- Copy the exact reviewed recipients and evidence.
  -- Only reviewed-award statuses and approval
  -- metadata are changed.

  select jsonb_agg(
    case
      when award.value->>'method' = 'review'
      then jsonb_set(
        award.value,
        '{status}',
        '"approved"'::jsonb,
        false
      )
      else award.value
    end
    order by award.ordinality
  )
  into v_approved_awards

  from jsonb_array_elements(
    v_edition.review_snapshot->'awards'
  ) with ordinality
    as award(value, ordinality);

  v_approved_payload :=
    v_edition.review_snapshot
    || jsonb_build_object(
      'status', 'approved',
      'awards', v_approved_awards,
      'approvedBy', p_commissioner_id,
      'approvedAt', v_approved_at,
      'publicationEnabled', false
    );

  update public.commissioner_approval_tasks t
  set
    status = 'approved',
    approved_by = p_commissioner_id,
    approved_at = v_approved_at
  where t.task_key = v_edition.approval_task_key
    and t.status = 'pending'
    and t.verified = true
    and t.revision = p_approval_revision;

  get diagnostics
    v_affected = row_count;

  if v_affected <> 1 then
    raise exception
      'Commissioner approval task changed.';
  end if;

  update public.annual_award_editions a
  set
    status = 'approved',
    review_payload = v_approved_payload,
    approved_by = p_commissioner_id,
    approved_at = v_approved_at
  where a.season = p_season
    and a.revision = v_edition.revision
    and a.status = 'awaiting-review';

  get diagnostics
    v_affected = row_count;

  if v_affected <> 1 then
    raise exception
      'Annual award edition changed.';
  end if;

  -- Approval does not publish, distribute,
  -- generate newsletters or spend money.

  return 'approved';

end;
$$;


-- Restrict award writes to controlled functions.
-- The existing public award reader retains SELECT.

revoke insert, update, delete
on public.annual_award_editions
from public, anon, authenticated, service_role;


revoke all
on function public.valid_annual_award_review_snapshot(
  integer, jsonb
)
from public, anon, authenticated, service_role;


revoke all
on function public.register_annual_award_review(
  text, uuid, text, integer, text, text, jsonb
)
from public, anon, authenticated;

grant execute
on function public.register_annual_award_review(
  text, uuid, text, integer, text, text, jsonb
)
to service_role;


revoke all
on function public.get_registered_annual_award_review(
  integer, text, text
)
from public, anon, authenticated;

grant execute
on function public.get_registered_annual_award_review(
  integer, text, text
)
to service_role;


revoke all
on function public.approve_registered_annual_awards(
  integer, text, text, text
)
from public, anon, authenticated;

grant execute
on function public.approve_registered_annual_awards(
  integer, text, text, text
)
to service_role;

commit;