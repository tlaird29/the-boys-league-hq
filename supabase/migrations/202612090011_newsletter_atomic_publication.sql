
begin;

create or replace function
public.publish_verified_newsletter(

  p_season integer,
  p_week integer,
  p_draft_id text,
  p_revision text,
  p_expected_updated_at timestamptz,
  p_expected_sections jsonb,
  p_expected_history jsonb,
  p_commissioner_id text

)
returns text

language plpgsql

security invoker

set search_path = public, pg_temp

as $function$

declare

  draft_row record;

  execution_row record;

  affected integer;

begin

  if p_season is null
    or p_season not between 2020 and 2100
    or p_week is null
    or p_week not between 1 and 20
    or p_draft_id is null
    or char_length(p_draft_id)
      not between 1 and 200
    or p_revision is null
    or p_revision !~ '^[a-f0-9]{64}$'
    or p_expected_updated_at is null
    or p_expected_sections is null
    or jsonb_typeof(p_expected_sections)
      <> 'array'
    or p_commissioner_id is null
    or char_length(btrim(p_commissioner_id))
      not between 1 and 200
  then

    return 'rejected';

  end if;

  select *

  into draft_row

  from public.weekly_newsletter_drafts

  where year = p_season

    and week = p_week

    and id::text = p_draft_id

  for update;

  if not found then

    return 'conflict';

  end if;

  if draft_row.status <> 'draft' then

    return 'conflict';

  end if;

  if draft_row.updated_at
      is distinct from p_expected_updated_at

    or to_jsonb(draft_row.sections)
      is distinct from p_expected_sections

    or to_jsonb(draft_row.history)
      is distinct from p_expected_history

  then

    return 'conflict';

  end if;

  select *

  into execution_row

  from public.newsletter_execution_records

  where season = p_season

    and week = p_week

    and draft_id = p_draft_id

    and revision = p_revision

  for update;

  if not found then

    return 'rejected';

  end if;

  if execution_row.source_verified
      is distinct from true

    or execution_row.scoring_final
      is distinct from true

    or execution_row.article_validated
      is distinct from true

    or execution_row.delivery_status
      is distinct from 'delivered'

    or execution_row.delivery_claimed_at
      is null

    or execution_row.provider_accepted_at
      is null

    or execution_row.delivered_at
      is null

    or execution_row.approved_at
      is null

    or execution_row.approved_by
      is distinct from p_commissioner_id

    or execution_row.provider_accepted_at
      < execution_row.delivery_claimed_at

    or execution_row.delivered_at
      < execution_row.provider_accepted_at

    or execution_row.approved_at
      < execution_row.delivered_at

    or execution_row.approved_at
      < draft_row.updated_at

  then

    return 'rejected';

  end if;

  update public.weekly_newsletter_drafts

  set

    status = 'published',

    published_at = now(),

    updated_at = now()

  where year = p_season

    and week = p_week

    and id::text = p_draft_id

    and status = 'draft'

    and updated_at =
      p_expected_updated_at;

  get diagnostics
    affected = row_count;

  if affected <> 1 then

    return 'conflict';

  end if;

  return 'published';

end;

$function$;

revoke all on function
public.publish_verified_newsletter(
  integer,
  integer,
  text,
  text,
  timestamptz,
  jsonb,
  jsonb,
  text
)
from public, anon, authenticated;

grant execute on function
public.publish_verified_newsletter(
  integer,
  integer,
  text,
  text,
  timestamptz,
  jsonb,
  jsonb,
  text
)
to service_role;

commit;
