
create table if not exists public.commissioner_approval_tasks (
  task_key text primary key
    check (task_key ~ '^[a-f0-9]{64}$'),

  category text not null
    check (
      category in (
        'newsletter',
        'annual-awards',
        'season-video'
      )
    ),

  season integer not null
    check (season between 2020 and 2100),

  week integer,

  revision text not null
    check (revision ~ '^[a-f0-9]{64}$'),

  verified boolean not null default false,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'approved',
        'published',
        'superseded'
      )
    ),

  ready_at timestamptz not null,

  approved_at timestamptz,

  approved_by text,

  created_at timestamptz not null
    default now(),

  check (
    (
      category = 'newsletter'
      and week is not null
      and week between 1 and 18
    )
    or (
      category <> 'newsletter'
      and week is null
    )
  ),

  check (
    status not in ('approved', 'published')
    or (
      verified = true
      and approved_at is not null
      and approved_by is not null
      and length(trim(approved_by)) > 0
      and approved_at >= ready_at
    )
  )
);

create unique index if not exists
commissioner_approval_revision_identity
on public.commissioner_approval_tasks (
  category,
  season,
  coalesce(week, 0),
  revision
);

create unique index if not exists
commissioner_one_pending_revision
on public.commissioner_approval_tasks (
  category,
  season,
  coalesce(week, 0)
)
where status = 'pending';

create table if not exists
public.commissioner_approval_notifications (
  task_key text not null
    references public.commissioner_approval_tasks(task_key),

  kind text not null
    check (kind in ('initial', 'reminder')),

  status text not null
    check (
      status in (
        'claimed',
        'accepted',
        'uncertain'
      )
    ),

  claimed_at timestamptz not null
    default now(),

  accepted_at timestamptz,

  provider_message_id text unique,

  primary key (task_key, kind),

  check (
    status <> 'accepted'
    or (
      accepted_at is not null
      and provider_message_id is not null
      and accepted_at >= claimed_at
    )
  )
);

alter table public.commissioner_approval_tasks
  enable row level security;

alter table public.commissioner_approval_notifications
  enable row level security;

revoke all
on public.commissioner_approval_tasks
from public, anon, authenticated, service_role;

revoke all
on public.commissioner_approval_notifications
from public, anon, authenticated, service_role;

grant select, insert, update
on public.commissioner_approval_tasks
to service_role;

grant select
on public.commissioner_approval_notifications
to service_role;

create or replace function
public.claim_commissioner_notification(
  p_task_key text,
  p_kind text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  affected integer;
begin
  if p_kind is null
    or p_kind not in ('initial', 'reminder')
  then
    return false;
  end if;

  perform 1
  from public.commissioner_approval_tasks
  where task_key = p_task_key
    and status = 'pending'
    and verified = true
    and ready_at <= now()
  for update;

  if not found then
    return false;
  end if;

  if p_kind = 'reminder'
    and not exists (
      select 1
      from public.commissioner_approval_notifications
      where task_key = p_task_key
        and kind = 'initial'
        and status = 'accepted'
    )
  then
    return false;
  end if;

  insert into
  public.commissioner_approval_notifications (
    task_key,
    kind,
    status
  )
  values (
    p_task_key,
    p_kind,
    'claimed'
  )
  on conflict (task_key, kind)
  do nothing;

  get diagnostics affected = row_count;

  return affected = 1;
end;
$$;

create or replace function
public.finish_commissioner_notification(
  p_task_key text,
  p_kind text,
  p_message_id text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  affected integer;
begin
  if p_message_id is not null
    and (
      length(trim(p_message_id)) = 0
      or length(p_message_id) > 200
    )
  then
    return false;
  end if;

  update public.commissioner_approval_notifications
  set
    status = case
      when p_message_id is null
        then 'uncertain'
      else 'accepted'
    end,

    provider_message_id = p_message_id,

    accepted_at = case
      when p_message_id is null
        then null
      else now()
    end

  where task_key = p_task_key
    and kind = p_kind
    and status = 'claimed';

  get diagnostics affected = row_count;

  return affected = 1;
end;
$$;

revoke all
on function public.claim_commissioner_notification(
  text, text
)
from public, anon, authenticated;

revoke all
on function public.finish_commissioner_notification(
  text, text, text
)
from public, anon, authenticated;

grant execute
on function public.claim_commissioner_notification(
  text, text
)
to service_role;

grant execute
on function public.finish_commissioner_notification(
  text, text, text
)
to service_role;
