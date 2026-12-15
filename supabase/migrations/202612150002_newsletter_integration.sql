begin;

alter table public.newsletter_week_evidence
add column if not exists source_payload jsonb;

create table if not exists public.newsletter_generation_receipts (
  season integer not null
    check (season between 2020 and 2100),

  week integer not null
    check (week between 1 and 20),

  scheduled_edition_date date not null,

  source_reference text not null
    check (length(trim(source_reference)) between 1 and 200),

  authorization_reference text not null
    check (length(trim(authorization_reference)) between 1 and 200),

  draft_id text not null,

  draft_snapshot jsonb not null,

  reviewed_at timestamptz not null default now(),

  primary key (season, week),

  unique (scheduled_edition_date),
  unique (draft_id),

  check (
    extract(isodow from scheduled_edition_date) = 3
  )
);

alter table public.newsletter_generation_receipts
enable row level security;

revoke all on public.newsletter_generation_receipts
from public, anon, authenticated;

grant select, insert
on public.newsletter_generation_receipts
to service_role;

create or replace function public.save_reviewed_newsletter_draft(
  p_season integer,
  p_week integer,
  p_delivery_date date,
  p_source_reference text,
  p_authorization_reference text,
  p_sections jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $function$

declare
  saved public.weekly_newsletter_drafts%rowtype;
  local_now timestamp :=
    now() at time zone 'America/Boise';

begin

  if p_season is null
    or p_season not between 2020 and 2100
    or p_week is null
    or p_week not between 1 and 20
    or p_delivery_date is distinct from local_now::date
    or extract(isodow from local_now) <> 3
    or extract(hour from local_now) < 9
    or extract(hour from local_now) >= 11
    or p_source_reference is null
    or p_authorization_reference is null
    or p_sections is null
    or jsonb_typeof(p_sections) <> 'array'
  then
    return false;
  end if;

  if jsonb_array_length(p_sections) <> 8 then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(
      'newsletter-generation-' ||
      p_season::text || '-' ||
      p_week::text,
      0
    )
  );

  perform 1
  from public.newsletter_week_evidence
  where season = p_season
    and week = p_week
    and scheduled_edition_date = p_delivery_date
    and source_reference = p_source_reference
    and authorization_reference =
      p_authorization_reference
    and source_verified = true
    and scoring_final = true
    and season_active = true
    and source_payload is not null
    and retrieved_at <= now()
    and retrieved_at >= now() - interval '24 hours'
  for share;

  if not found then
    return false;
  end if;

  if exists (
    select 1
    from public.weekly_newsletter_drafts
    where year = p_season
      and week = p_week
  ) then
    return false;
  end if;

  insert into public.weekly_newsletter_drafts (
    year,
    week,
    status,
    sections,
    history,
    updated_at
  )
  values (
    p_season,
    p_week,
    'draft',
    p_sections,
    '[]'::jsonb,
    now()
  )
  on conflict do nothing
  returning * into saved;

  if not found then
    return false;
  end if;

  insert into public.newsletter_generation_receipts (
    season,
    week,
    scheduled_edition_date,
    source_reference,
    authorization_reference,
    draft_id,
    draft_snapshot
  )
  values (
    p_season,
    p_week,
    p_delivery_date,
    p_source_reference,
    p_authorization_reference,
    saved.id::text,
    to_jsonb(saved)
  );

  return true;

end;

$function$;

revoke all on function public.save_reviewed_newsletter_draft(
  integer,
  integer,
  date,
  text,
  text,
  jsonb
)
from public, anon, authenticated;

grant execute on function public.save_reviewed_newsletter_draft(
  integer,
  integer,
  date,
  text,
  text,
  jsonb
)
to service_role;

commit;