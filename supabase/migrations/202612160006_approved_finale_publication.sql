begin;

-- Annual awards can only be published from their
-- exact registered, commissioner-approved edition.

create or replace function
public.publish_registered_annual_awards(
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
  v_edition public.annual_award_editions%rowtype;
  v_task public.commissioner_approval_tasks%rowtype;
  v_review jsonb;
  v_awards jsonb;
  v_expected_payload jsonb;
begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or p_approval_revision is null
    or p_approval_revision !~ '^[a-f0-9]{64}$'
    or nullif(trim(p_commissioner_id), '') is null
    or nullif(trim(p_authorization_reference), '') is null
  then
    return 'invalid';
  end if;

  perform pg_advisory_xact_lock(
    16122025,
    p_season
  );

  select *
  into v_edition
  from public.annual_award_editions a
  where a.season = p_season
    and a.approval_revision = p_approval_revision
    and a.authorization_reference =
      p_authorization_reference
    and a.source = 'yahoo'
  for update;

  if not found then
    return 'unavailable';
  end if;

  select *
  into v_task
  from public.commissioner_approval_tasks t
  where t.task_key = v_edition.approval_task_key
    and t.category = 'annual-awards'
    and t.season = p_season
    and t.week is null
    and t.revision = p_approval_revision
    and t.verified = true
  for update;

  if not found then
    return 'approval-required';
  end if;

  if
    v_edition.approved_by is distinct from
      p_commissioner_id
    or v_task.approved_by is distinct from
      p_commissioner_id
    or v_edition.approved_at is null
    or v_task.approved_at is distinct from
      v_edition.approved_at
    or v_edition.approved_at > now()
    or v_edition.season_complete is not true
    or v_edition.historical_coverage_verified is not true
  then
    return 'approval-required';
  end if;

  if exists (
    select 1
    from public.annual_award_editions newer
    where newer.season = p_season
      and newer.revision > v_edition.revision
  ) then
    return 'stale';
  end if;

  if
    v_edition.status = 'published'
    and v_task.status = 'published'
    and v_edition.published_at is not null
  then
    return 'already-published';
  end if;

  if
    v_edition.status <> 'approved'
    or v_task.status <> 'approved'
    or v_edition.published_at is not null
  then
    return 'approval-required';
  end if;

  v_review :=
    public.get_registered_annual_award_review(
      p_season,
      p_approval_revision,
      p_authorization_reference
    );

  if
    v_review is null
    or v_review->>'status' is distinct from 'approved'
  then
    return 'verification-required';
  end if;

  -- Reconstruct the permitted approved payload.
  -- Recipients, evidence, award names and automatic
  -- calculations must match the reviewed snapshot.

  select jsonb_agg(
    case
      when a.value->>'method' = 'review'
      then jsonb_set(
        a.value,
        '{status}',
        '"approved"'::jsonb,
        false
      )
      else a.value
    end
    order by a.ordinality
  )
  into v_awards
  from jsonb_array_elements(
    v_edition.review_snapshot->'awards'
  ) with ordinality as a(value, ordinality);

  v_expected_payload :=
    v_edition.review_snapshot
    || jsonb_build_object(
      'status', 'approved',
      'awards', v_awards,
      'approvedBy', v_edition.approved_by,
      'approvedAt', v_edition.approved_at,
      'publicationEnabled', false
    );

  if
    v_edition.review_payload is distinct from
      v_expected_payload
  then
    return 'verification-required';
  end if;

  if exists (
    select 1
    from public.annual_award_editions a
    where a.season = p_season
      and a.status = 'published'
  ) then
    return 'conflict';
  end if;

  update public.annual_award_editions
  set
    status = 'published',
    published_at = now()
  where season = p_season
    and revision = v_edition.revision;

  update public.commissioner_approval_tasks
  set status = 'published'
  where task_key = v_task.task_key;

  return 'published';

end;
$$;


-- Documentary publication requires the exact approved
-- video, its private-storage registration, and completed
-- annual awards and season archive.

create or replace function
public.publish_registered_season_documentary(
  p_season integer,
  p_approval_revision text,
  p_video_fingerprint text,
  p_commissioner_id text,
  p_authorization_reference text,
  p_award_authorization_reference text,
  p_archive_authorization_reference text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_review public.season_video_reviews%rowtype;
  v_storage public.documentary_storage_registry%rowtype;
  v_task public.commissioner_approval_tasks%rowtype;
  v_registered jsonb;
begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or p_approval_revision is null
    or p_approval_revision !~ '^[a-f0-9]{64}$'
    or p_video_fingerprint is null
    or p_video_fingerprint !~ '^[a-f0-9]{64}$'
    or nullif(trim(p_commissioner_id), '') is null
    or nullif(trim(p_authorization_reference), '') is null
    or nullif(trim(p_award_authorization_reference), '') is null
    or nullif(trim(p_archive_authorization_reference), '') is null
  then
    return 'invalid';
  end if;

  -- Serialize award and video publication for
  -- this season in a consistent lock order.

  perform pg_advisory_xact_lock(
    16122025,
    p_season
  );

  perform pg_advisory_xact_lock(
    16122026,
    p_season
  );

  select v.*
  into v_review
  from public.season_video_reviews v
  join public.commissioner_approval_tasks t
    on t.task_key = v.approval_task_key
  where v.season = p_season
    and t.revision = p_approval_revision
    and v.authorization_reference =
      p_authorization_reference
    and v.video_fingerprint =
      p_video_fingerprint
  for update of v;

  if not found then
    return 'unavailable';
  end if;

  select *
  into v_storage
  from public.documentary_storage_registry s
  where s.season = v_review.season
    and s.revision = v_review.revision
    and s.object_path = v_review.storage_path
    and s.source_fingerprint =
      v_review.source_fingerprint
    and s.video_fingerprint =
      p_video_fingerprint
  for update;

  if not found then
    return 'verification-required';
  end if;

  select *
  into v_task
  from public.commissioner_approval_tasks t
  where t.task_key = v_review.approval_task_key
    and t.category = 'season-video'
    and t.season = p_season
    and t.week is null
    and t.revision = p_approval_revision
    and t.verified = true
  for update;

  if not found then
    return 'approval-required';
  end if;

  if
    v_review.approved_by is distinct from
      p_commissioner_id
    or v_task.approved_by is distinct from
      p_commissioner_id
    or v_review.approved_at is null
    or v_review.approved_at > now()
    or v_review.approved_at is distinct from
      v_task.approved_at
    or v_review.inspection_passed is not true
    or v_review.factual_review_passed is not true
    or v_storage.media_verified is not true
    or v_storage.final_approval_fingerprint
      is distinct from p_video_fingerprint
  then
    return 'approval-required';
  end if;

  if exists (
    select 1
    from public.season_video_reviews newer
    where newer.season = p_season
      and newer.revision > v_review.revision
  ) or exists (
    select 1
    from public.documentary_storage_registry newer
    where newer.season = p_season
      and newer.revision > v_storage.revision
  ) then
    return 'stale';
  end if;

  if not exists (
    select 1
    from public.annual_award_editions a
    join public.commissioner_approval_tasks t
      on t.task_key = a.approval_task_key
    where a.season = p_season
      and a.status = 'published'
      and a.authorization_reference =
        p_award_authorization_reference
      and a.season_complete = true
      and a.historical_coverage_verified = true
      and a.approved_by = p_commissioner_id
      and a.published_at <= now()
      and t.category = 'annual-awards'
      and t.season = a.season
      and t.revision = a.approval_revision
      and t.status = 'published'
      and t.verified = true
  ) then
    return 'awaiting-awards';
  end if;

  if not exists (
    select 1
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
      and a.authorization_evidence =
        p_archive_authorization_reference
      and a.published_at <= now()
  ) then
    return 'awaiting-archive';
  end if;

  if
    v_task.status = 'published'
    and v_storage.status = 'published'
    and v_storage.publication_authorized = true
    and v_storage.published_at is not null
    and v_storage.published_at =
      v_review.published_at
  then
    return 'already-published';
  end if;

  if
    v_task.status <> 'approved'
    or v_storage.status <> 'approved'
    or v_storage.publication_authorized is not false
    or v_storage.published_at is not null
    or v_review.published_at is not null
  then
    return 'approval-required';
  end if;

  v_registered :=
    public.get_documentary_final_review(
      p_season,
      p_approval_revision,
      p_authorization_reference
    );

  if
    v_registered is null
    or v_registered->>'status'
      is distinct from 'approved'
  then
    return 'verification-required';
  end if;

  if exists (
    select 1
    from public.documentary_storage_registry s
    where s.season = p_season
      and s.status = 'published'
  ) then
    return 'conflict';
  end if;

  update public.documentary_storage_registry
  set
    status = 'published',
    publication_authorized = true,
    published_at = now()
  where season = p_season
    and revision = v_storage.revision;

  update public.season_video_reviews
  set published_at = now()
  where season = p_season
    and revision = v_review.revision;

  update public.commissioner_approval_tasks
  set status = 'published'
  where task_key = v_task.task_key;

  -- No storage bucket is made public.
  -- No video URL is exposed by this function.

  return 'published';

end;
$$;


revoke all
on function public.publish_registered_annual_awards(
  integer, text, text, text
)
from public, anon, authenticated;

grant execute
on function public.publish_registered_annual_awards(
  integer, text, text, text
)
to service_role;


revoke all
on function public.publish_registered_season_documentary(
  integer, text, text, text, text, text, text
)
from public, anon, authenticated;

grant execute
on function public.publish_registered_season_documentary(
  integer, text, text, text, text, text, text
)
to service_role;


revoke insert, update, delete
on public.season_video_reviews
from public, anon, authenticated, service_role;

commit;