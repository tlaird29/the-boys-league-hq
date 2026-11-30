begin;

create table if not exists public.blti_refresh_locks (
  lock_name text primary key,

  owner_token uuid not null,

  acquired_at timestamptz not null,

  expires_at timestamptz not null,

  constraint blti_refresh_lock_name
    check (lock_name = 'blti-valuation-refresh'),

  constraint blti_refresh_lock_expiration
    check (expires_at > acquired_at)
);

alter table public.blti_refresh_locks
  enable row level security;

revoke all on table public.blti_refresh_locks
from public, anon, authenticated, service_role;

-- Acquire an exclusive refresh lease.

create or replace function public.blti_acquire_refresh_lock(
  p_owner_token uuid,
  p_lease_seconds integer default 300
)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_acquired boolean;
begin
  if p_owner_token is null then
    raise exception 'Refresh owner token is required';
  end if;

  if p_lease_seconds is null
    or p_lease_seconds < 1
    or p_lease_seconds > 900
  then
    raise exception 'Invalid refresh lease duration';
  end if;

  insert into public.blti_refresh_locks as existing (
    lock_name,
    owner_token,
    acquired_at,
    expires_at
  )
  values (
    'blti-valuation-refresh',
    p_owner_token,
    clock_timestamp(),
    clock_timestamp() +
      make_interval(secs => p_lease_seconds)
  )
  on conflict (lock_name)
  do update set
    owner_token = excluded.owner_token,
    acquired_at = clock_timestamp(),
    expires_at = clock_timestamp() +
      make_interval(secs => p_lease_seconds)
  where existing.expires_at <= clock_timestamp()
  returning true into v_acquired;

  return coalesce(v_acquired, false);
end;
$$;

-- Confirm that a refresh still owns a valid lease.

create or replace function public.blti_verify_refresh_lock(
  p_owner_token uuid
)
returns boolean
language sql
volatile
security invoker
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.blti_refresh_locks
    where lock_name = 'blti-valuation-refresh'
      and owner_token = p_owner_token
      and expires_at > clock_timestamp()
  );
$$;

-- Only the current owner may release its lease.

create or replace function public.blti_release_refresh_lock(
  p_owner_token uuid
)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_released boolean;
begin
  delete from public.blti_refresh_locks
  where lock_name = 'blti-valuation-refresh'
    and owner_token = p_owner_token
  returning true into v_released;

  return coalesce(v_released, false);
end;
$$;

-- Keep all application access disabled until activation.

revoke all on function
  public.blti_acquire_refresh_lock(uuid, integer)
from public, anon, authenticated, service_role;

revoke all on function
  public.blti_verify_refresh_lock(uuid)
from public, anon, authenticated, service_role;

revoke all on function
  public.blti_release_refresh_lock(uuid)
from public, anon, authenticated, service_role;

commit;