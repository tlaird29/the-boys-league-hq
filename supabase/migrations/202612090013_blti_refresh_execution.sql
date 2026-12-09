
create table if not exists public.blti_refresh_execution (
  execution_key text primary key,

  owner_token uuid not null,

  status text not null
    check (
      status in (
        'running',
        'completed',
        'failed'
      )
    ),

  attempts integer not null default 1
    check (attempts between 1 and 3),

  started_at timestamptz not null
    default now(),

  lease_expires_at timestamptz not null,

  completed_at timestamptz,

  updated_at timestamptz not null
    default now()
);

alter table public.blti_refresh_execution
  enable row level security;

revoke all
on public.blti_refresh_execution
from public, anon, authenticated, service_role;

grant select
on public.blti_refresh_execution
to service_role;

create or replace function public.claim_blti_refresh(
  p_execution_key text,
  p_owner_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  affected integer;
begin
  if p_execution_key is null
    or p_execution_key !~
      '^blti-[0-9]{4}-[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or p_owner_token is null
  then
    return false;
  end if;

  insert into public.blti_refresh_execution (
    execution_key,
    owner_token,
    status,
    attempts,
    started_at,
    lease_expires_at,
    updated_at
  )
  values (
    p_execution_key,
    p_owner_token,
    'running',
    1,
    now(),
    now() + interval '15 minutes',
    now()
  )
  on conflict (execution_key)
  do update set
    owner_token = excluded.owner_token,
    status = 'running',
    attempts =
      blti_refresh_execution.attempts + 1,
    started_at = now(),
    lease_expires_at =
      now() + interval '15 minutes',
    completed_at = null,
    updated_at = now()
  where
    blti_refresh_execution.attempts < 3
    and (
      blti_refresh_execution.status = 'failed'
      or (
        blti_refresh_execution.status = 'running'
        and
        blti_refresh_execution.lease_expires_at <= now()
      )
    );

  get diagnostics affected = row_count;

  return affected = 1;
end;
$$;

create or replace function public.finish_blti_refresh(
  p_execution_key text,
  p_owner_token uuid,
  p_successful boolean
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  affected integer;
begin
  if p_successful is null then
    return false;
  end if;

  update public.blti_refresh_execution
  set
    status = case
      when p_successful then 'completed'
      else 'failed'
    end,
    completed_at = now(),
    updated_at = now()
  where
    execution_key = p_execution_key
    and owner_token = p_owner_token
    and status = 'running'
    and lease_expires_at > now();

  get diagnostics affected = row_count;

  return affected = 1;
end;
$$;

revoke all
on function public.claim_blti_refresh(text, uuid)
from public, anon, authenticated;

revoke all
on function public.finish_blti_refresh(text, uuid, boolean)
from public, anon, authenticated;

grant execute
on function public.claim_blti_refresh(text, uuid)
to service_role;

grant execute
on function public.finish_blti_refresh(text, uuid, boolean)
to service_role;
