begin transaction read only;

-- REPORT 1
-- Protected production tables and RLS.

with expected_tables(table_name) as (
  values
    ('documentary_storage_registry'),
    ('blti_valuation_datasets'),
    ('blti_refresh_locks'),
    ('season_archives'),
    ('season_archive_managers'),
    ('season_archive_weeks'),
    ('season_archive_weekly_trophies'),
    ('season_archive_awards'),
    ('season_archive_award_recipients'),
    ('season_archive_superlatives'),
    ('season_archive_events'),
    ('season_video_reviews'),
    ('commissioner_approval_tasks'),
    ('commissioner_approval_notifications'),
    ('historical_finale_executions'),
    ('newsletter_week_evidence'),
    ('newsletter_generation_receipts'),
    ('newsletter_execution_records')
)

select
  e.table_name,

  c.oid is not null
    as table_exists,

  coalesce(
    c.relrowsecurity,
    false
  ) as rls_enabled,

  case when c.oid is not null then
    has_table_privilege(
      'anon', c.oid, 'SELECT'
    )
  end as anon_can_read,

  case when c.oid is not null then
    has_table_privilege(
      'anon', c.oid, 'INSERT'
    )
  end as anon_can_insert,

  case when c.oid is not null then
    has_table_privilege(
      'anon', c.oid, 'UPDATE'
    )
  end as anon_can_update,

  case when c.oid is not null then
    has_table_privilege(
      'anon', c.oid, 'DELETE'
    )
  end as anon_can_delete,

  case when c.oid is not null then
    has_table_privilege(
      'authenticated', c.oid, 'SELECT'
    )
  end as authenticated_can_read,

  case when c.oid is not null then
    has_table_privilege(
      'authenticated', c.oid, 'INSERT'
    )
  end as authenticated_can_insert,

  case when c.oid is not null then
    has_table_privilege(
      'authenticated', c.oid, 'UPDATE'
    )
  end as authenticated_can_update,

  case when c.oid is not null then
    has_table_privilege(
      'authenticated', c.oid, 'DELETE'
    )
  end as authenticated_can_delete,

  case when c.oid is not null then
    has_table_privilege(
      'service_role', c.oid, 'SELECT'
    )
  end as service_role_can_read,

  case when c.oid is not null then
    has_table_privilege(
      'service_role', c.oid, 'INSERT'
    )
  end as service_role_can_insert,

  case when c.oid is not null then
    has_table_privilege(
      'service_role', c.oid, 'UPDATE'
    )
  end as service_role_can_update,

  case when c.oid is not null then
    has_table_privilege(
      'service_role', c.oid, 'DELETE'
    )
  end as service_role_can_delete

from expected_tables e

left join pg_namespace n
  on n.nspname = 'public'

left join pg_class c
  on c.relnamespace = n.oid
  and c.relname = e.table_name
  and c.relkind in ('r', 'p')

order by e.table_name;


-- REPORT 2
-- Protected functions and legacy bypasses.

with expected_functions(function_name) as (
  values
    ('blti_write_valuation_bundle'),
    ('blti_read_player_history'),
    ('blti_read_valuation_datasets'),
    ('blti_acquire_refresh_lock'),
    ('blti_release_refresh_lock'),
    ('blti_verify_refresh_lock'),
    ('season_archive_write'),
    ('season_archive_read'),
    ('season_archive_list'),
    ('protect_documentary_storage_revision'),
    ('synchronize_documentary_storage_approval'),
    ('register_documentary_private_review'),
    ('get_documentary_final_review'),
    ('season_video_approval_revision'),
    ('approve_registered_season_video'),
    ('register_verified_season_video'),
    ('approve_season_video_revision'),
    ('claim_historical_finale_execution'),
    ('finish_historical_finale_execution'),
    ('claim_commissioner_notification'),
    ('finish_commissioner_notification'),
    ('save_reviewed_newsletter_draft'),
    ('register_scheduled_newsletter'),
    ('claim_newsletter_delivery'),
    ('record_newsletter_acceptance'),
    ('mark_newsletter_delivery_uncertain'),
    ('confirm_newsletter_delivery'),
    ('record_newsletter_revision_approval'),
    ('publish_verified_newsletter')
)

select
  e.function_name,

  p.oid is not null
    as function_exists,

  case when p.oid is not null then
    pg_get_function_identity_arguments(p.oid)
  end as function_arguments,

  p.prosecdef
    as security_definer,

  case when p.oid is not null then
    has_function_privilege(
      'anon', p.oid, 'EXECUTE'
    )
  end as anon_can_execute,

  case when p.oid is not null then
    has_function_privilege(
      'authenticated', p.oid, 'EXECUTE'
    )
  end as authenticated_can_execute,

  case when p.oid is not null then
    has_function_privilege(
      'service_role', p.oid, 'EXECUTE'
    )
  end as service_role_can_execute

from expected_functions e

left join pg_namespace n
  on n.nspname = 'public'

left join pg_proc p
  on p.pronamespace = n.oid
  and p.proname = e.function_name

order by
  e.function_name,
  function_arguments;


-- REPORT 3
-- Important production indexes.

with expected_indexes(index_name) as (
  values
    ('season_archive_unique_award_recipient'),
    ('documentary_storage_one_published_per_season'),
    ('season_video_approval_task_identity'),
    ('historical_finale_single_documentary_execution'),
    ('historical_finale_single_season_action')
)

select
  e.index_name,

  c.oid is not null
    as index_exists,

  i.indisunique
    as is_unique,

  i.indisvalid
    as is_valid,

  i.indisready
    as is_ready

from expected_indexes e

left join pg_namespace n
  on n.nspname = 'public'

left join pg_class c
  on c.relnamespace = n.oid
  and c.relname = e.index_name
  and c.relkind = 'i'

left join pg_index i
  on i.indexrelid = c.oid

order by e.index_name;


-- REPORT 4
-- Documentary revision and approval protection.

with expected_triggers(
  table_name,
  trigger_name
) as (
  values
    (
      'documentary_storage_registry',
      'protect_documentary_storage_revision_trigger'
    ),
    (
      'season_video_reviews',
      'synchronize_documentary_storage_approval_trigger'
    )
)

select
  e.table_name,

  e.trigger_name,

  t.oid is not null
    as trigger_exists,

  t.tgenabled
    as trigger_enabled

from expected_triggers e

left join pg_namespace n
  on n.nspname = 'public'

left join pg_class c
  on c.relnamespace = n.oid
  and c.relname = e.table_name

left join pg_trigger t
  on t.tgrelid = c.oid
  and t.tgname = e.trigger_name
  and not t.tgisinternal

order by
  e.table_name,
  e.trigger_name;


-- REPORT 5
-- Public and storage schema RLS inventory.
-- No application records or media are retrieved.

select
  n.nspname as schema_name,

  c.relname as table_name,

  c.relrowsecurity
    as rls_enabled,

  has_table_privilege(
    'anon', c.oid, 'SELECT'
  ) as anon_can_read,

  has_table_privilege(
    'anon', c.oid, 'INSERT'
  ) as anon_can_insert,

  has_table_privilege(
    'anon', c.oid, 'UPDATE'
  ) as anon_can_update,

  has_table_privilege(
    'anon', c.oid, 'DELETE'
  ) as anon_can_delete,

  has_table_privilege(
    'authenticated', c.oid, 'SELECT'
  ) as authenticated_can_read,

  has_table_privilege(
    'authenticated', c.oid, 'INSERT'
  ) as authenticated_can_insert,

  has_table_privilege(
    'authenticated', c.oid, 'UPDATE'
  ) as authenticated_can_update,

  has_table_privilege(
    'authenticated', c.oid, 'DELETE'
  ) as authenticated_can_delete

from pg_class c

join pg_namespace n
  on n.oid = c.relnamespace

where n.nspname in (
  'public',
  'storage'
)

and c.relkind in ('r', 'p')

order by
  n.nspname,
  c.relname;


-- REPORT 6
-- Sensitive function access expectations.
-- Missing functions are reported, not silently passed.

with expected_access(
  function_signature,
  service_execution_expected
) as (
  values
    (
      'public.get_documentary_final_review(integer,text,text)',
      true
    ),
    (
      'public.approve_registered_season_video(integer,integer,text,text,text,text)',
      true
    ),
    (
      'public.register_documentary_private_review(text,uuid,text,integer,integer,text,text,text,bigint,numeric,timestamp with time zone,text)',
      true
    ),
    (
      'public.register_verified_season_video(integer,integer,text,text,text,numeric,timestamp with time zone,text)',
      false
    ),
    (
      'public.approve_season_video_revision(integer,integer,text,text,text)',
      false
    ),
    (
      'public.synchronize_documentary_storage_approval()',
      false
    )
),

resolved as (
  select
    e.*,
    to_regprocedure(
      e.function_signature
    ) as function_oid
  from expected_access e
)

select
  r.function_signature,

  r.service_execution_expected,

  case
    when r.function_oid is null then
      'MISSING'

    when has_function_privilege(
      'anon',
      r.function_oid::oid,
      'EXECUTE'
    ) then
      'UNEXPECTED_ANON_ACCESS'

    when has_function_privilege(
      'authenticated',
      r.function_oid::oid,
      'EXECUTE'
    ) then
      'UNEXPECTED_AUTHENTICATED_ACCESS'

    when has_function_privilege(
      'service_role',
      r.function_oid::oid,
      'EXECUTE'
    ) is distinct from
      r.service_execution_expected then
      'UNEXPECTED_SERVICE_ACCESS'

    else
      'PASS'

  end as permission_status

from resolved r

order by r.function_signature;


-- REPORT 7
-- Storage infrastructure metadata only.
-- Actual bucket privacy, policies, signed URLs,
-- and hosted media integrity require live verification.

select
  to_regclass(
    'storage.buckets'
  ) is not null as storage_buckets_available,

  to_regclass(
    'storage.objects'
  ) is not null as storage_objects_available,

  false as live_storage_verified;


rollback;