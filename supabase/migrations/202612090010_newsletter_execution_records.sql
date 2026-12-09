
begin;

create table if not exists
public.newsletter_execution_records (

  season integer not null
    check (season between 2020 and 2100),

  week integer not null
    check (week between 1 and 20),

  draft_id text not null
    check (
      char_length(draft_id)
        between 1 and 200
    ),

  revision text not null
    check (
      revision ~ '^[a-f0-9]{64}$'
    ),

  source_reference text not null
    check (
      char_length(source_reference)
        between 1 and 200
    ),

  source_verified boolean not null
    default false,

  scoring_final boolean not null
    default false,

  article_validated boolean not null
    default false,

  delivery_key text unique,

  delivery_status text not null
    default 'pending'
    check (
      delivery_status in (
        'pending',
        'claimed',
        'accepted',
        'delivered',
        'uncertain'
      )
    ),

  delivery_claimed_at timestamptz,

  provider_message_id text unique,

  provider_accepted_at timestamptz,

  delivered_at timestamptz,

  approved_at timestamptz,

  approved_by text,

  created_at timestamptz not null
    default now(),

  updated_at timestamptz not null
    default now(),

  primary key (
    season,
    week,
    draft_id,
    revision
  ),

  check (
    delivery_key is null
    or delivery_key ~
      '^boys-newsletter-[a-f0-9]{64}$'
  ),

  check (
    delivery_status = 'pending'
    or (
      delivery_key is not null
      and delivery_claimed_at is not null
    )
  ),

  check (
    delivery_status not in (
      'accepted',
      'delivered'
    )
    or (
      provider_message_id is not null
      and provider_accepted_at is not null
    )
  ),

  check (
    delivery_status <> 'delivered'
    or delivered_at is not null
  ),

  check (
    (
      approved_at is null
      and approved_by is null
    )
    or (
      approved_at is not null
      and approved_by is not null
      and delivery_status = 'delivered'
    )
  )
);

alter table
public.newsletter_execution_records
enable row level security;

revoke all on
public.newsletter_execution_records
from public, anon, authenticated;

grant select, insert, update
on public.newsletter_execution_records
to service_role;

create or replace function
public.claim_newsletter_delivery(

  p_season integer,

  p_week integer,

  p_draft_id text,

  p_revision text,

  p_delivery_key text

)
returns boolean

language plpgsql

security invoker

set search_path = public, pg_temp

as $function$

declare

  affected integer;

begin

  if p_delivery_key is null
    or p_delivery_key !~
      '^boys-newsletter-[a-f0-9]{64}$'
  then

    raise exception
      'Invalid newsletter delivery key';

  end if;

  update public.newsletter_execution_records

  set

    delivery_key = p_delivery_key,

    delivery_status = 'claimed',

    delivery_claimed_at = now(),

    updated_at = now()

  where season = p_season

    and week = p_week

    and draft_id = p_draft_id

    and revision = p_revision

    and delivery_status = 'pending'

    and source_verified = true

    and scoring_final = true

    and article_validated = true

    and approved_at is null;

  get diagnostics
    affected = row_count;

  return affected = 1;

end;

$function$;

create or replace function
public.record_newsletter_acceptance(

  p_season integer,

  p_week integer,

  p_draft_id text,

  p_revision text,

  p_delivery_key text,

  p_message_id text,

  p_accepted_at timestamptz

)
returns boolean

language plpgsql

security invoker

set search_path = public, pg_temp

as $function$

declare

  affected integer;

begin

  if p_message_id is null

    or char_length(p_message_id)
      not between 1 and 200

    or p_accepted_at is null

    or p_accepted_at >
      now() + interval '5 minutes'

  then

    raise exception
      'Invalid provider receipt';

  end if;

  update public.newsletter_execution_records

  set

    delivery_status = 'accepted',

    provider_message_id = p_message_id,

    provider_accepted_at = p_accepted_at,

    updated_at = now()

  where season = p_season

    and week = p_week

    and draft_id = p_draft_id

    and revision = p_revision

    and delivery_key = p_delivery_key

    and delivery_status = 'claimed';

  get diagnostics
    affected = row_count;

  if affected = 1 then

    return true;

  end if;

  return exists (

    select 1

    from public.newsletter_execution_records

    where season = p_season

      and week = p_week

      and draft_id = p_draft_id

      and revision = p_revision

      and delivery_key = p_delivery_key

      and provider_message_id = p_message_id

      and provider_accepted_at = p_accepted_at

      and delivery_status in (
        'accepted',
        'delivered'
      )

  );

end;

$function$;

create or replace function
public.mark_newsletter_delivery_uncertain(

  p_season integer,

  p_week integer,

  p_draft_id text,

  p_revision text,

  p_delivery_key text

)
returns boolean

language plpgsql

security invoker

set search_path = public, pg_temp

as $function$

declare

  affected integer;

begin

  update public.newsletter_execution_records

  set

    delivery_status = 'uncertain',

    updated_at = now()

  where season = p_season

    and week = p_week

    and draft_id = p_draft_id

    and revision = p_revision

    and delivery_key = p_delivery_key

    and delivery_status = 'claimed';

  get diagnostics
    affected = row_count;

  return affected = 1;

end;

$function$;

create or replace function
public.confirm_newsletter_delivery(

  p_message_id text,

  p_delivered_at timestamptz

)
returns boolean

language plpgsql

security invoker

set search_path = public, pg_temp

as $function$

declare

  affected integer;

begin

  if p_message_id is null

    or char_length(p_message_id)
      not between 1 and 200

    or p_delivered_at is null

    or p_delivered_at >
      now() + interval '5 minutes'

  then

    raise exception
      'Invalid delivery confirmation';

  end if;

  update public.newsletter_execution_records

  set

    delivery_status = 'delivered',

    delivered_at = p_delivered_at,

    updated_at = now()

  where provider_message_id = p_message_id

    and delivery_status = 'accepted'

    and p_delivered_at >= provider_accepted_at;

  get diagnostics
    affected = row_count;

  if affected = 1 then

    return true;

  end if;

  return exists (

    select 1

    from public.newsletter_execution_records

    where provider_message_id = p_message_id

      and delivery_status = 'delivered'

  );

end;

$function$;

create or replace function
public.record_newsletter_revision_approval(

  p_season integer,

  p_week integer,

  p_draft_id text,

  p_revision text,

  p_approved_by text

)
returns boolean

language plpgsql

security invoker

set search_path = public, pg_temp

as $function$

declare

  affected integer;

begin

  if p_approved_by is null

    or char_length(
      btrim(p_approved_by)
    ) not between 1 and 200

  then

    raise exception
      'Invalid commissioner identity';

  end if;

  update public.newsletter_execution_records

  set

    approved_at = now(),

    approved_by = p_approved_by,

    updated_at = now()

  where season = p_season

    and week = p_week

    and draft_id = p_draft_id

    and revision = p_revision

    and source_verified = true

    and scoring_final = true

    and article_validated = true

    and delivery_status = 'delivered'

    and approved_at is null;

  get diagnostics
    affected = row_count;

  if affected = 1 then

    return true;

  end if;

  return exists (

    select 1

    from public.newsletter_execution_records

    where season = p_season

      and week = p_week

      and draft_id = p_draft_id

      and revision = p_revision

      and approved_at is not null

      and approved_by = p_approved_by

  );

end;

$function$;

revoke all on function
public.claim_newsletter_delivery(
  integer, integer, text, text, text
)
from public, anon, authenticated;

revoke all on function
public.record_newsletter_acceptance(
  integer, integer, text, text,
  text, text, timestamptz
)
from public, anon, authenticated;

revoke all on function
public.mark_newsletter_delivery_uncertain(
  integer, integer, text, text, text
)
from public, anon, authenticated;

revoke all on function
public.confirm_newsletter_delivery(
  text, timestamptz
)
from public, anon, authenticated;

revoke all on function
public.record_newsletter_revision_approval(
  integer, integer, text, text, text
)
from public, anon, authenticated;

grant execute on function
public.claim_newsletter_delivery(
  integer, integer, text, text, text
)
to service_role;

grant execute on function
public.record_newsletter_acceptance(
  integer, integer, text, text,
  text, text, timestamptz
)
to service_role;

grant execute on function
public.mark_newsletter_delivery_uncertain(
  integer, integer, text, text, text
)
to service_role;

grant execute on function
public.confirm_newsletter_delivery(
  text, timestamptz
)
to service_role;

grant execute on function
public.record_newsletter_revision_approval(
  integer, integer, text, text, text
)
to service_role;

commit;
