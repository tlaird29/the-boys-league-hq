
begin;

alter table public.blti_refresh_execution
add column if not exists snapshot_id text
references public.blti_unified_snapshots(snapshot_id);

create unique index if not exists
blti_execution_snapshot_unique
on public.blti_refresh_execution(snapshot_id)
where snapshot_id is not null;

create or replace function
public.finalize_blti_refresh(
  p_execution_key text,
  p_owner_token uuid,
  p_record jsonb
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  execution public.blti_refresh_execution%rowtype;
  snapshot public.blti_unified_snapshots%rowtype;
begin

  if p_execution_key is null
    or p_owner_token is null
    or p_record is null
    or jsonb_typeof(p_record) <> 'object'
  then
    return false;
  end if;

  select *
  into execution
  from public.blti_refresh_execution
  where execution_key = p_execution_key
  for update;

  if not found then
    return false;
  end if;

  if execution.owner_token <> p_owner_token then
    return false;
  end if;

  select *
  into snapshot
  from jsonb_populate_record(
    null::public.blti_unified_snapshots,
    p_record
  );

  if execution.status = 'completed' then
    return exists (
      select 1
      from public.blti_unified_snapshots s
      where s.snapshot_id = execution.snapshot_id
        and s.snapshot_id = snapshot.snapshot_id
        and s.payload_hash = snapshot.payload_hash
        and s.payload = snapshot.payload
    );
  end if;

  if execution.status <> 'running'
    or execution.lease_expires_at <= clock_timestamp()
    or snapshot.season is null
    or snapshot.calculated_at is null
    or snapshot.calculated_at >
      clock_timestamp()
    or snapshot.calculated_at <
      execution.started_at - interval '5 minutes'
    or p_execution_key <>
      'blti-' || snapshot.season::text || '-' ||
      to_char(
        snapshot.calculated_at
          at time zone 'America/Boise',
        'YYYY-MM-DD'
      )
  then
    return false;
  end if;

  insert into public.blti_unified_snapshots (
    snapshot_id,
    season,
    league_key,
    through_week,
    calculated_at,
    formula_version,
    source_authorization_reference,
    payload,
    payload_hash
  )
  values (
    snapshot.snapshot_id,
    snapshot.season,
    snapshot.league_key,
    snapshot.through_week,
    snapshot.calculated_at,
    snapshot.formula_version,
    snapshot.source_authorization_reference,
    snapshot.payload,
    snapshot.payload_hash
  );

  update public.blti_refresh_execution
  set
    status = 'completed',
    snapshot_id = snapshot.snapshot_id,
    completed_at = clock_timestamp(),
    updated_at = clock_timestamp()
  where execution_key = p_execution_key
    and owner_token = p_owner_token;

  return true;

end;
$$;

revoke all on function
public.finalize_blti_refresh(text, uuid, jsonb)
from public, anon, authenticated;

grant execute on function
public.finalize_blti_refresh(text, uuid, jsonb)
to service_role;

commit;
