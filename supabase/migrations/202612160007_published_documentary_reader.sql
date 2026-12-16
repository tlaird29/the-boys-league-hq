begin;

create or replace function
public.get_published_season_documentary(
  p_season integer,
  p_documentary_authorization_reference text,
  p_award_authorization_reference text,
  p_archive_authorization_reference text,
  p_commissioner_id text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb;
  v_archive jsonb;
begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or nullif(
      trim(p_documentary_authorization_reference),
      ''
    ) is null
    or nullif(
      trim(p_award_authorization_reference),
      ''
    ) is null
    or nullif(
      trim(p_archive_authorization_reference),
      ''
    ) is null
    or nullif(trim(p_commissioner_id), '') is null
  then
    return null;
  end if;

  select jsonb_build_object(
    'season', s.season,
    'revision', s.revision,
    'sourceFingerprint', s.source_fingerprint,
    'videoFingerprint', s.video_fingerprint,
    'approvalRevision', t.revision,
    'objectPath', s.object_path,
    'byteLength', s.byte_length,
    'contentType', s.content_type,
    'durationSeconds', v.duration_seconds,
    'status', s.status,
    'mediaVerified', s.media_verified,
    'finalApprovalFingerprint',
      s.final_approval_fingerprint,
    'publicationAuthorized',
      s.publication_authorized,
    'publishedAt', s.published_at
  )
  into v_result

  from public.documentary_storage_registry s

  join public.season_video_reviews v
    on v.season = s.season
    and v.revision = s.revision
    and v.source_fingerprint =
      s.source_fingerprint
    and v.video_fingerprint =
      s.video_fingerprint
    and v.storage_path = s.object_path

  join public.commissioner_approval_tasks t
    on t.task_key = v.approval_task_key

  where s.season = p_season

    and s.status = 'published'

    and s.media_verified = true

    and s.content_type = 'video/mp4'

    and s.publication_authorized = true

    and s.final_approval_fingerprint =
      s.video_fingerprint

    and s.published_at is not null

    and s.published_at <= now()

    and v.authorization_reference =
      p_documentary_authorization_reference

    and v.inspection_passed = true

    and v.factual_review_passed = true

    and v.duration_seconds between 115 and 125

    and v.approved_by = p_commissioner_id

    and v.approved_at is not null

    and v.approved_at <= s.published_at

    and v.published_at = s.published_at

    and t.category = 'season-video'

    and t.season = s.season

    and t.week is null

    and t.verified = true

    and t.status = 'published'

    and t.approved_by = p_commissioner_id

    and t.approved_at = v.approved_at

    and t.revision =
      public.season_video_approval_revision(
        s.season,
        s.revision,
        s.source_fingerprint,
        s.video_fingerprint
      )

    and not exists (
      select 1
      from public.season_video_reviews newer
      where newer.season = s.season
        and newer.revision > s.revision
    )

    and not exists (
      select 1
      from public.documentary_storage_registry newer
      where newer.season = s.season
        and newer.revision > s.revision
    )

    and exists (
      select 1
      from public.annual_award_editions a
      join public.commissioner_approval_tasks q
        on q.task_key = a.approval_task_key
      where a.season = p_season
        and a.status = 'published'
        and a.source = 'yahoo'
        and a.authorization_reference =
          p_award_authorization_reference
        and a.approved_by = p_commissioner_id
        and a.season_complete = true
        and a.historical_coverage_verified = true
        and a.published_at <= now()
        and q.category = 'annual-awards'
        and q.season = a.season
        and q.week is null
        and q.revision = a.approval_revision
        and q.verified = true
        and q.status = 'published'
        and q.approved_by = a.approved_by
        and q.approved_at = a.approved_at
    )

    and exists (
      select 1
      from public.season_archives a
      where a.season_year = p_season
        and a.status = 'published'
        and a.authorization_evidence =
          p_archive_authorization_reference
        and a.season_complete = true
        and a.historical_coverage_verified = true
        and a.standings_verified = true
        and a.player_coverage_verified = true
        and a.source_access_authorized = true
        and a.retention_authorized = true
        and a.commissioner_approved = true
        and a.published_at <= now()
        and a.superseded_at is null
    );

  if v_result is null then
    return null;
  end if;

  -- Use the existing complete archive validator.
  -- An incomplete archive cannot authorize playback.

  begin

    v_archive :=
      public.season_archive_read(p_season);

  exception
    when others then
      return null;
  end;

  if
    v_archive is null
    or v_archive->>'status'
      is distinct from 'available'
  then
    return null;
  end if;

  return v_result;

end;
$$;


-- Authorized archive source adapter.
-- Preserve the original locked archive reader.

create or replace function
public.read_authorized_season_archive(
  p_season integer,
  p_authorization_reference text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb;
begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or nullif(
      trim(p_authorization_reference),
      ''
    ) is null
  then
    return null;
  end if;

  if not exists (
    select 1
    from public.season_archives a
    where a.season_year = p_season
      and a.status = 'published'
      and a.authorization_evidence =
        p_authorization_reference
      and a.published_at <= now()
      and a.superseded_at is null
  ) then
    return null;
  end if;

  begin

    v_result :=
      public.season_archive_read(p_season);

  exception
    when others then
      return null;
  end;

  if v_result->>'status'
    is distinct from 'available'
  then
    return null;
  end if;

  return v_result;

end;
$$;


revoke all
on function public.get_published_season_documentary(
  integer,
  text,
  text,
  text,
  text
)
from public, anon, authenticated;

grant execute
on function public.get_published_season_documentary(
  integer,
  text,
  text,
  text,
  text
)
to service_role;


revoke all
on function public.read_authorized_season_archive(
  integer,
  text
)
from public, anon, authenticated;

grant execute
on function public.read_authorized_season_archive(
  integer,
  text
)
to service_role;


-- No direct table or private storage access
-- is granted to website visitors.

commit;