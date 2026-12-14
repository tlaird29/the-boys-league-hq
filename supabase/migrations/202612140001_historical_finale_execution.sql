
create table if not exists public.historical_finale_executions (
  execution_key text primary key,
  season integer not null
    check (season between 2020 and 2100),
  action text not null
    check (
      action in (
        'generate-awards',
        'publish-approved-awards',
        'prepare-archive',
        'produce-documentary',
        'publish-approved-documentary'
      )
    ),
  input_revision text not null,
  status text not null default 'pending'
    check (
      status in (
        'pending',
        'running',
        'completed',
        'failed',
        'uncertain'
      )
    ),
  owner_token uuid,
  lease_expires_at timestamptz,
  attempts integer not null default 0
    check (attempts >= 0),
  result_reference text,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,

  unique (season, action, input_revision),

  check (
    status <> 'running'
    or (
      owner_token is not null
      and lease_expires_at is not null
    )
  ),

  check (
    status <> 'completed'
    or (
      result_reference is not null
      and completed_at is not null
    )
  )
);

alter table public.historical_finale_executions
  enable row level security;

revoke all
  on public.historical_finale_executions
  from public, anon, authenticated;

grant select, insert, update
  on public.historical_finale_executions
  to service_role;

create unique index if not exists
  historical_finale_single_documentary_execution
on public.historical_finale_executions ((1))
where action = 'produce-documentary'
  and status in ('running', 'uncertain');

create unique index if not exists
  historical_finale_single_season_action
on public.historical_finale_executions (
  season,
  action
)
where status in ('running', 'uncertain');

create or replace function
  public.claim_historical_finale_execution(
    p_execution_key text,
    p_season integer,
    p_action text,
    p_input_revision text,
    p_owner_token uuid,
    p_lease_seconds integer default 900
  )
returns text
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  existing_row
    public.historical_finale_executions%rowtype;
begin
  if p_execution_key is null
    or p_execution_key !~ '^[a-f0-9]{64}$'
    or p_season is null
    or p_season not between 2020 and 2100
    or p_action is null
    or p_action not in (
      'generate-awards',
      'publish-approved-awards',
      'prepare-archive',
      'produce-documentary',
      'publish-approved-documentary'
    )
    or p_input_revision is null
    or length(trim(p_input_revision)) = 0
    or length(p_input_revision) > 200
    or p_owner_token is null
    or p_lease_seconds is null
    or p_lease_seconds not between 60 and 3600
  then
    return 'invalid';
  end if;

  perform pg_advisory_xact_lock(2026121401);

  update public.historical_finale_executions
  set
    status = 'uncertain',
    failure_reason = 'Execution lease expired; reconciliation required.',
    updated_at = now()
  where status = 'running'
    and lease_expires_at <= now();

  select *
  into existing_row
  from public.historical_finale_executions
  where execution_key = p_execution_key
  for update;

  if found then
    if existing_row.season <> p_season
      or existing_row.action <> p_action
      or existing_row.input_revision <> p_input_revision
    then
      return 'conflict';
    end if;

    if existing_row.status = 'completed' then
      return 'already-completed';
    end if;

    if existing_row.status = 'uncertain' then
      return 'reconciliation-required';
    end if;

    if existing_row.status = 'running' then
      return 'busy';
    end if;

    if existing_row.status = 'failed' then
      return 'review-required';
    end if;
  end if;

  if exists (
    select 1
    from public.historical_finale_executions
    where season = p_season
      and action = p_action
      and status in ('running', 'uncertain')
  ) then
    return 'busy';
  end if;

  if p_action = 'produce-documentary'
    and exists (
      select 1
      from public.historical_finale_executions
      where action = 'produce-documentary'
        and status in ('running', 'uncertain')
    )
  then
    return 'busy';
  end if;

  insert into public.historical_finale_executions (
    execution_key,
    season,
    action,
    input_revision,
    status,
    owner_token,
    lease_expires_at,
    attempts,
    updated_at
  )
  values (
    p_execution_key,
    p_season,
    p_action,
    p_input_revision,
    'running',
    p_owner_token,
    now() + make_interval(secs => p_lease_seconds),
    1,
    now()
  )
  on conflict (execution_key)
  do update set
    status = 'running',
    owner_token = excluded.owner_token,
    lease_expires_at = excluded.lease_expires_at,
    attempts =
      historical_finale_executions.attempts + 1,
    updated_at = now()
  where historical_finale_executions.status = 'pending';

  if not found then
    return 'conflict';
  end if;

  return 'claimed';

exception
  when unique_violation then
    return 'conflict';
end;
$$;

create or replace function
  public.finish_historical_finale_execution(
    p_execution_key text,
    p_owner_token uuid,
    p_status text,
    p_result_reference text default null,
    p_failure_reason text default null
  )
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_status is null
    or p_status not in (
      'completed',
      'failed',
      'uncertain'
    )
  then
    return false;
  end if;

  if p_status = 'completed'
    and (
      p_result_reference is null
      or length(trim(p_result_reference)) = 0
      or length(p_result_reference) > 500
    )
  then
    return false;
  end if;

  update public.historical_finale_executions
  set
    status = p_status,
    result_reference = p_result_reference,
    failure_reason = left(p_failure_reason, 500),
    completed_at = case
      when p_status = 'completed' then now()
      else null
    end,
    updated_at = now()
  where execution_key = p_execution_key
    and owner_token = p_owner_token
    and status = 'running'
    and lease_expires_at > now();

  return found;
end;
$$;

revoke all on function
  public.claim_historical_finale_execution(
    text, integer, text, text, uuid, integer
  )
from public, anon, authenticated;

grant execute on function
  public.claim_historical_finale_execution(
    text, integer, text, text, uuid, integer
  )
to service_role;

revoke all on function
  public.finish_historical_finale_execution(
    text, uuid, text, text, text
  )
from public, anon, authenticated;

grant execute on function
  public.finish_historical_finale_execution(
    text, uuid, text, text, text
  )
to service_role;
