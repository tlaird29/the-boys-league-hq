begin;

create table if not exists
public.documentary_storage_registry (
  season integer not null
    check (season between 2020 and 2100),

  revision integer not null
    check (revision >= 1),

  source_fingerprint text not null
    check (
      source_fingerprint ~ '^[a-f0-9]{64}$'
    ),

  video_fingerprint text not null
    check (
      video_fingerprint ~ '^[a-f0-9]{64}$'
    ),

  object_path text not null unique,

  byte_length bigint not null
    check (
      byte_length > 0
      and byte_length <= 262144000
    ),

  content_type text not null
    default 'video/mp4'
    check (content_type = 'video/mp4'),

  status text not null
    default 'draft'
    check (
      status in (
        'draft',
        'verified',
        'approved',
        'published',
        'superseded'
      )
    ),

  media_verified boolean not null
    default false,

  final_approval_fingerprint text,

  publication_authorized boolean not null
    default false,

  created_at timestamptz not null
    default now(),

  published_at timestamptz,

  primary key (season, revision),

  check (
    object_path =
      season::text
      || '/revision-'
      || revision::text
      || '/'
      || video_fingerprint
      || '.mp4'
  ),

  check (
    final_approval_fingerprint is null
    or final_approval_fingerprint =
      video_fingerprint
  ),

  check (
    status not in (
      'verified',
      'approved',
      'published'
    )
    or media_verified = true
  ),

  check (
    status not in (
      'approved',
      'published'
    )
    or (
      final_approval_fingerprint is not null
      and final_approval_fingerprint =
        video_fingerprint
    )
  ),

  check (
    (
      status = 'published'
      and media_verified = true
      and publication_authorized = true
      and final_approval_fingerprint is not null
      and final_approval_fingerprint =
        video_fingerprint
      and published_at is not null
    )
    or status = 'superseded'
    or (
      status not in (
        'published',
        'superseded'
      )
      and published_at is null
    )
  )
);

create unique index if not exists
  documentary_storage_one_published_per_season
on public.documentary_storage_registry (
  season
)
where status = 'published';

alter table public.documentary_storage_registry
  enable row level security;

revoke all
on public.documentary_storage_registry
from public, anon, authenticated, service_role;

create or replace function
public.protect_documentary_storage_revision()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin

  if tg_op = 'DELETE' then

    if old.status in (
      'published',
      'superseded'
    ) then
      raise exception
        'Published or superseded documentary revisions cannot be deleted.';
    end if;

    return old;

  end if;

  if old.status in (
    'published',
    'superseded'
  ) then
    raise exception
      'Published or superseded documentary revisions cannot be modified.';
  end if;

  if
    new.season is distinct from old.season
    or new.revision is distinct from old.revision
    or new.source_fingerprint is distinct from old.source_fingerprint
    or new.video_fingerprint is distinct from old.video_fingerprint
    or new.object_path is distinct from old.object_path
    or new.byte_length is distinct from old.byte_length
    or new.content_type is distinct from old.content_type
    or new.created_at is distinct from old.created_at
  then
    raise exception
      'Documentary storage identity cannot be changed.';
  end if;

  return new;

end;
$$;

revoke all
on function public.protect_documentary_storage_revision()
from public, anon, authenticated, service_role;

drop trigger if exists
  protect_documentary_storage_revision_trigger
on public.documentary_storage_registry;

create trigger
  protect_documentary_storage_revision_trigger
before update or delete
on public.documentary_storage_registry
for each row
execute function
  public.protect_documentary_storage_revision();

create or replace function
public.register_documentary_private_review(
  p_execution_key text,
  p_owner_token uuid,
  p_input_revision text,
  p_season integer,
  p_revision integer,
  p_source_fingerprint text,
  p_video_fingerprint text,
  p_storage_path text,
  p_byte_length bigint,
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
  v_execution
    public.historical_finale_executions%rowtype;

  v_existing
    public.documentary_storage_registry%rowtype;

  v_registration text;

begin

  if
    p_season is null
    or p_season not between 2020 and 2100
    or p_revision is null
    or p_revision < 1
    or p_execution_key is null
    or p_execution_key !~ '^[a-f0-9]{64}$'
    or p_owner_token is null
    or nullif(trim(p_input_revision), '') is null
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
    or p_byte_length is null
    or p_byte_length <= 0
    or p_byte_length > 262144000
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

  perform pg_advisory_xact_lock(
    16122026,
    p_season
  );

  select *
  into v_execution
  from public.historical_finale_executions
  where execution_key = p_execution_key
    and season = p_season
    and action = 'produce-documentary'
    and input_revision = p_input_revision
    and owner_token = p_owner_token
  for update;

  if not found then
    return 'claim-invalid';
  end if;

  if v_execution.status = 'completed' then

    if
      v_execution.result_reference = p_storage_path
      and exists (
        select 1
        from public.documentary_storage_registry
        where season = p_season
          and revision = p_revision
          and source_fingerprint =
            p_source_fingerprint
          and video_fingerprint =
            p_video_fingerprint
          and object_path = p_storage_path
          and byte_length = p_byte_length
          and media_verified = true
      )
      and exists (
        select 1
        from public.season_video_reviews
        where season = p_season
          and revision = p_revision
          and source_fingerprint =
            p_source_fingerprint
          and video_fingerprint =
            p_video_fingerprint
          and storage_path = p_storage_path
          and authorization_reference =
            p_authorization_reference
          and approval_task_key is not null
      )
    then
      return 'already-completed';
    end if;

    return 'conflict';

  end if;

  if
    v_execution.status <> 'running'
    or v_execution.lease_expires_at is null
    or v_execution.lease_expires_at <= now()
  then
    return 'reconciliation-required';
  end if;

  if exists (
    select 1
    from public.documentary_storage_registry
    where season = p_season
      and revision > p_revision
  ) then
    return 'stale';
  end if;

  select *
  into v_existing
  from public.documentary_storage_registry
  where season = p_season
    and revision = p_revision
  for update;

  if found then

    if
      v_existing.source_fingerprint
        is distinct from p_source_fingerprint
      or v_existing.video_fingerprint
        is distinct from p_video_fingerprint
      or v_existing.object_path
        is distinct from p_storage_path
      or v_existing.byte_length
        is distinct from p_byte_length
      or v_existing.media_verified is not true
      or v_existing.status <> 'verified'
      or v_existing.published_at is not null
    then
      return 'conflict';
    end if;

  end if;

  v_registration :=
    public.register_verified_season_video(
      p_season,
      p_revision,
      p_source_fingerprint,
      p_video_fingerprint,
      p_storage_path,
      p_duration_seconds,
      p_inspected_at,
      p_authorization_reference
    );

  if v_registration not in (
    'registered',
    'already-registered'
  ) then
    return v_registration;
  end if;

  insert into public.documentary_storage_registry (
    season,
    revision,
    source_fingerprint,
    video_fingerprint,
    object_path,
    byte_length,
    content_type,
    status,
    media_verified,
    final_approval_fingerprint,
    publication_authorized,
    published_at
  )
  values (
    p_season,
    p_revision,
    p_source_fingerprint,
    p_video_fingerprint,
    p_storage_path,
    p_byte_length,
    'video/mp4',
    'verified',
    true,
    null,
    false,
    null
  )
  on conflict (season, revision)
  do nothing;

  if not public.finish_historical_finale_execution(
    p_execution_key,
    p_owner_token,
    'completed',
    p_storage_path,
    null
  ) then

    raise exception
      'Documentary execution completion could not be confirmed.';

  end if;

  return 'registered';

end;
$$;

-- All new registrations must pass the
-- private-storage and execution-lease checks.

revoke execute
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
from public, anon, authenticated, service_role;

revoke all
on function public.register_documentary_private_review(
  text,
  uuid,
  text,
  integer,
  integer,
  text,
  text,
  text,
  bigint,
  numeric,
  timestamptz,
  text
)
from public, anon, authenticated;

grant execute
on function public.register_documentary_private_review(
  text,
  uuid,
  text,
  integer,
  integer,
  text,
  text,
  text,
  bigint,
  numeric,
  timestamptz,
  text
)
to service_role;

commit;