
begin;

alter table
public.newsletter_execution_records
add column if not exists
scheduled_delivery_date date;

create unique index if not exists
newsletter_unique_scheduled_delivery
on public.newsletter_execution_records (
  scheduled_delivery_date
)
where scheduled_delivery_date is not null;

create or replace function
public.register_scheduled_newsletter(

  p_season integer,
  p_week integer,
  p_draft_id text,
  p_revision text,
  p_source_reference text,
  p_expected_updated_at timestamptz,
  p_delivery_date date

)
returns boolean

language plpgsql

security invoker

set search_path = public, pg_temp

as $function$

declare

  affected integer;

  local_today date :=
    (now() at time zone 'America/Boise')::date;

begin

  if p_season is null
    or p_season not between 2020 and 2100
    or p_week is null
    or p_week not between 1 and 20
    or p_draft_id is null
    or char_length(btrim(p_draft_id))
      not between 1 and 200
    or p_revision is null
    or p_revision !~ '^[a-f0-9]{64}$'
    or p_source_reference is null
    or char_length(btrim(p_source_reference))
      not between 1 and 200
    or p_expected_updated_at is null
    or p_delivery_date is null
    or extract(isodow from p_delivery_date) <> 3
    or p_delivery_date < local_today
    or p_delivery_date > local_today + 7
  then

    raise exception
      'Invalid newsletter schedule registration';

  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(
      'newsletter-schedule-' ||
      p_delivery_date::text,
      0
    )
  );

  perform 1
  from public.weekly_newsletter_drafts
  where id::text = p_draft_id
    and year = p_season
    and week = p_week
    and status = 'draft'
    and updated_at = p_expected_updated_at
  for update;

  if not found then
    return false;
  end if;

  if exists (

    select 1
    from public.newsletter_execution_records
    where scheduled_delivery_date =
      p_delivery_date

  ) then

    return exists (

      select 1
      from public.newsletter_execution_records
      where season = p_season
        and week = p_week
        and draft_id = p_draft_id
        and revision = p_revision
        and source_reference =
          p_source_reference
        and scheduled_delivery_date =
          p_delivery_date
        and delivery_status = 'pending'
        and source_verified = true
        and scoring_final = true
        and article_validated = true

    );

  end if;

  insert into
  public.newsletter_execution_records (

    season,
    week,
    draft_id,
    revision,
    source_reference,
    source_verified,
    scoring_final,
    article_validated,
    delivery_status,
    scheduled_delivery_date

  )
  values (

    p_season,
    p_week,
    p_draft_id,
    p_revision,
    p_source_reference,
    true,
    true,
    true,
    'pending',
    p_delivery_date

  )

  on conflict do nothing;

  get diagnostics affected = row_count;

  return affected = 1;

end;

$function$;

revoke all on function
public.register_scheduled_newsletter(
  integer,
  integer,
  text,
  text,
  text,
  timestamptz,
  date
)
from public, anon, authenticated;

grant execute on function
public.register_scheduled_newsletter(
  integer,
  integer,
  text,
  text,
  text,
  timestamptz,
  date
)
to service_role;

commit;
