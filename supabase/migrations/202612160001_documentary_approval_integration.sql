begin;

alter table public.season_video_reviews
  add column if not exists authorization_reference text,
  add column if not exists approval_task_key text
    references public.commissioner_approval_tasks(task_key);

create unique index if not exists
  season_video_approval_task_identity
on public.season_video_reviews (
  approval_task_key
)
where approval_task_key is not null;

create or replace function
public.season_video_approval_revision(
  p_season integer,
  p_revision integer,
  p_source_fingerprint text,
  p_video_fingerprint text
)
returns text
language sql
immutable
strict
set search_path = pg_catalog, public
as $$
  select encode(
    sha256(
      convert_to(
        format(
          '[%s,%s,"%s","%s"]',
          p_season,
          p_revision,
          p_source_fingerprint,
          p_video_fingerprint
        ),
        'UTF8'
      )
    ),
    'hex'
  );
$$;

create or replace function
public.register_verified_season_video(
  p_season integer,
  p_revision integer,
  p_source_fingerprint text,
  p_video_fingerprint text,
  p_storage_path text,
  p_duration_seconds numeric,
  p_inspected_at timestamptz,
  p_authorization_reference text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_revision text;
  v_task_key text;
  v_existing public.season_video_reviews%rowtype;
begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or p_revision is null
    or p_revision < 1
    or p_source_fingerprint is null
    or p_source_fingerprint !~ '^[a-f0-9]{64}$'
    or p_video_fingerprint is null
    or p_video_fingerprint !~ '^[a-f0-9]{64}$'
    or p_storage_path is distinct from format(
      '%s/revision-%s/%s.mp4',
      p_season,
      p_revision,
      p_video_fingerprint
    )
    or p_duration_seconds is null
    or p_duration_seconds not between 115 and 125
    or p_inspected_at is null
    or p_inspected_at > now()
    or nullif(
      trim(p_authorization_reference),
      ''
    ) is null
    or length(p_authorization_reference) > 500
  then
    return 'invalid';
  end if;

  -- Registration and approval share the same
  -- season-level transaction lock.

  perform pg_advisory_xact_lock(
    16122026,
    p_season
  );

  if exists (
    select 1
    from public.season_video_reviews
    where season = p_season
      and revision > p_revision
  ) then
    return 'stale';
  end if;

  v_revision :=
    public.season_video_approval_revision(
      p_season,
      p_revision,
      p_source_fingerprint,
      p_video_fingerprint
    );

  v_task_key := encode(
    sha256(
      convert_to(
        format(
          '["season-video",%s,null,"%s"]',
          p_season,
          v_revision
        ),
        'UTF8'
      )
    ),
    'hex'
  );

  select *
  into v_existing
  from public.season_video_reviews
  where season = p_season
    and revision = p_revision
  for update;

  if found then

    if
      v_existing.source_fingerprint =
        p_source_fingerprint
      and v_existing.video_fingerprint =
        p_video_fingerprint
      and v_existing.storage_path =
        p_storage_path
      and v_existing.duration_seconds =
        p_duration_seconds
      and v_existing.inspected_at =
        p_inspected_at
      and v_existing.inspection_passed
      and v_existing.factual_review_passed
      and v_existing.authorization_reference =
        p_authorization_reference
      and v_existing.approval_task_key =
        v_task_key
      and exists (
        select 1
        from public.commissioner_approval_tasks
        where task_key = v_task_key
          and category = 'season-video'
          and season = p_season
          and week is null
          and revision = v_revision
          and verified = true
          and status in (
            'pending',
            'approved',
            'published'
          )
      )
    then
      return 'already-registered';
    end if;

    -- Never overwrite a previous review or
    -- substitute different media for a revision.

    return 'conflict';

  end if;

  if exists (
    select 1
    from public.commissioner_approval_tasks
    where task_key = v_task_key
  ) then
    return 'conflict';
  end if;

  -- Old pending video approvals are invalidated.
  -- Approved and published history is preserved.

  update public.commissioner_approval_tasks
  set status = 'superseded'
  where category = 'season-video'
    and season = p_season
    and week is null
    and status = 'pending';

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
    'season-video',
    p_season,
    null,
    v_revision,
    true,
    'pending',
    now()
  );

  insert into public.season_video_reviews (
    season,
    revision,
    source_fingerprint,
    video_fingerprint,
    storage_path,
    duration_seconds,
    inspection_passed,
    factual_review_passed,
    inspected_at,
    authorization_reference,
    approval_task_key
  )
  values (
    p_season,
    p_revision,
    p_source_fingerprint,
    p_video_fingerprint,
    p_storage_path,
    p_duration_seconds,
    true,
    true,
    p_inspected_at,
    p_authorization_reference,
    v_task_key
  );

  return 'registered';

end;
$$;

create or replace function
public.approve_registered_season_video(
  p_season integer,
  p_revision integer,
  p_source_fingerprint text,
  p_video_fingerprint text,
  p_commissioner_id text,
  p_authorization_reference text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_review public.season_video_reviews%rowtype;
  v_task public.commissioner_approval_tasks%rowtype;
  v_revision text;
  v_approved_at timestamptz := now();
begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or p_revision is null
    or p_revision < 1
    or p_source_fingerprint is null
    or p_source_fingerprint !~ '^[a-f0-9]{64}$'
    or p_video_fingerprint is null
    or p_video_fingerprint !~ '^[a-f0-9]{64}$'
    or nullif(trim(p_commissioner_id), '') is null
    or length(p_commissioner_id) > 200
    or nullif(
      trim(p_authorization_reference),
      ''
    ) is null
  then
    return 'invalid';
  end if;

  perform pg_advisory_xact_lock(
    16122026,
    p_season
  );

  if exists (
    select 1
    from public.season_video_reviews
    where season = p_season
      and revision > p_revision
  ) then
    return 'stale';
  end if;

  select *
  into v_review
  from public.season_video_reviews
  where season = p_season
    and revision = p_revision
  for update;

  if not found then
    return 'missing';
  end if;

  if
    v_review.approval_task_key is null
    or v_review.source_fingerprint
      is distinct from p_source_fingerprint
    or v_review.video_fingerprint
      is distinct from p_video_fingerprint
    or v_review.authorization_reference
      is distinct from p_authorization_reference
    or v_review.inspection_passed is not true
    or v_review.factual_review_passed is not true
    or v_review.inspected_at > v_approved_at
  then
    return 'conflict';
  end if;

  v_revision :=
    public.season_video_approval_revision(
      p_season,
      p_revision,
      p_source_fingerprint,
      p_video_fingerprint
    );

  select *
  into v_task
  from public.commissioner_approval_tasks
  where task_key = v_review.approval_task_key
    and category = 'season-video'
    and season = p_season
    and week is null
    and revision = v_revision
    and verified = true
    and ready_at <= v_approved_at
  for update;

  if not found then
    return 'conflict';
  end if;

  if
    v_task.status in ('approved', 'published')
    and v_review.approved_by = p_commissioner_id
    and v_task.approved_by = p_commissioner_id
    and v_review.approved_at is not null
    and v_task.approved_at =
      v_review.approved_at
  then
    return 'already-approved';
  end if;

  if
    v_task.status <> 'pending'
    or v_review.approved_by is not null
    or v_review.approved_at is not null
    or v_review.published_at is not null
  then
    return 'conflict';
  end if;

  update public.season_video_reviews
  set
    approved_by = p_commissioner_id,
    approved_at = v_approved_at
  where season = p_season
    and revision = p_revision;

  update public.commissioner_approval_tasks
  set
    status = 'approved',
    approved_by = p_commissioner_id,
    approved_at = v_approved_at
  where task_key = v_review.approval_task_key;

  -- Approval does not publish the video.

  return 'approved';

end;
$$;

-- Disable the legacy approval path so approvals
-- cannot bypass the commissioner task queue.

revoke execute
on function public.approve_season_video_revision(
  integer,
  integer,
  text,
  text,
  text
)
from public, anon, authenticated, service_role;

-- New reviews must use atomic registration.

revoke insert
on public.season_video_reviews
from service_role;

revoke all
on function public.season_video_approval_revision(
  integer,
  integer,
  text,
  text
)
from public, anon, authenticated;

revoke all
on function public.register_verified_season_video(
  integer,
  integer,
  text,
  text,
  text,
  numeric,
  timestamptz,
  text
)
from public, anon, authenticated;

revoke all
on function public.approve_registered_season_video(
  integer,
  integer,
  text,
  text,
  text,
  text
)
from public, anon, authenticated;

grant execute
on function public.season_video_approval_revision(
  integer,
  integer,
  text,
  text
)
to service_role;

grant execute
on function public.register_verified_season_video(
  integer,
  integer,
  text,
  text,
  text,
  numeric,
  timestamptz,
  text
)
to service_role;

grant execute
on function public.approve_registered_season_video(
  integer,
  integer,
  text,
  text,
  text,
  text
)
to service_role;

commit;