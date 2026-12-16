begin;

create or replace function
public.get_documentary_final_review(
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
    'season', v.season,
    'revision', v.revision,
    'sourceFingerprint', v.source_fingerprint,
    'videoFingerprint', v.video_fingerprint,
    'approvalRevision', t.revision,
    'storagePath', s.object_path,
    'byteLength', s.byte_length,
    'durationSeconds', v.duration_seconds,
    'inspectedAt', v.inspected_at,
    'status', t.status,
    'approvedAt', v.approved_at
  )

  from public.season_video_reviews v

  join public.documentary_storage_registry s
    on s.season = v.season
    and s.revision = v.revision
    and s.source_fingerprint =
      v.source_fingerprint
    and s.video_fingerprint =
      v.video_fingerprint
    and s.object_path =
      v.storage_path

  join public.commissioner_approval_tasks t
    on t.task_key =
      v.approval_task_key

  where v.season = p_season

    and p_season between 2020 and 2100

    and p_approval_revision ~
      '^[a-f0-9]{64}$'

    and nullif(
      trim(p_authorization_reference),
      ''
    ) is not null

    and v.authorization_reference =
      p_authorization_reference

    and v.inspection_passed = true

    and v.factual_review_passed = true

    and v.inspected_at <= now()

    and s.media_verified = true

    and t.category = 'season-video'

    and t.season = v.season

    and t.week is null

    and t.verified = true

    and t.ready_at <= now()

    and t.revision =
      p_approval_revision

    and t.revision =
      public.season_video_approval_revision(
        v.season,
        v.revision,
        v.source_fingerprint,
        v.video_fingerprint
      )

    and v.published_at is null

    and s.published_at is null

    and (
      (
        t.status = 'pending'
        and s.status = 'verified'
        and s.final_approval_fingerprint is null
        and v.approved_at is null
        and v.approved_by is null
      )
      or (
        t.status = 'approved'
        and s.status = 'approved'
        and s.final_approval_fingerprint =
          v.video_fingerprint
        and v.approved_by is not null
        and v.approved_by =
          t.approved_by
        and v.approved_at is not null
        and v.approved_at =
          t.approved_at
      )
    )

    and not exists (
      select 1
      from public.season_video_reviews newer
      where newer.season = v.season
        and newer.revision > v.revision
    )

    and not exists (
      select 1
      from public.documentary_storage_registry newer
      where newer.season = s.season
        and newer.revision > s.revision
    )

  limit 1;

$$;

create or replace function
public.synchronize_documentary_storage_approval()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_affected integer;
begin

  if old.approved_at is not null then

    if
      new.approved_at is distinct from old.approved_at
      or new.approved_by is distinct from old.approved_by
    then
      raise exception
        'Documentary approval cannot be overwritten.';
    end if;

    return new;

  end if;

  if new.approved_at is null then
    return new;
  end if;

  if
    new.approved_by is null
    or length(trim(new.approved_by)) = 0
    or new.inspection_passed is not true
    or new.factual_review_passed is not true
    or new.approval_task_key is null
  then
    raise exception
      'Verified commissioner approval required.';
  end if;

  perform pg_advisory_xact_lock(
    16122026,
    new.season
  );

  if exists (
    select 1
    from public.documentary_storage_registry newer
    where newer.season = new.season
      and newer.revision > new.revision
  ) then
    raise exception
      'A newer documentary revision exists.';
  end if;

  update public.documentary_storage_registry s

  set
    status = 'approved',

    final_approval_fingerprint =
      new.video_fingerprint

  where s.season = new.season

    and s.revision = new.revision

    and s.source_fingerprint =
      new.source_fingerprint

    and s.video_fingerprint =
      new.video_fingerprint

    and s.object_path =
      new.storage_path

    and s.status = 'verified'

    and s.media_verified = true

    and s.final_approval_fingerprint is null

    and s.published_at is null;

  get diagnostics
    v_affected = row_count;

  if v_affected <> 1 then
    raise exception
      'Verified private documentary storage is unavailable.';
  end if;

  -- The review, storage registry, and commissioner
  -- approval task are updated in the same transaction.
  -- Approval does not publish the documentary.

  return new;

end;
$$;

drop trigger if exists
  synchronize_documentary_storage_approval_trigger
on public.season_video_reviews;

create trigger
  synchronize_documentary_storage_approval_trigger
after update of approved_at, approved_by
on public.season_video_reviews
for each row
execute function
  public.synchronize_documentary_storage_approval();

revoke all
on function public.get_documentary_final_review(
  integer,
  text,
  text
)
from public, anon, authenticated;

grant execute
on function public.get_documentary_final_review(
  integer,
  text,
  text
)
to service_role;

revoke all
on function
public.synchronize_documentary_storage_approval()
from public, anon, authenticated, service_role;

commit;