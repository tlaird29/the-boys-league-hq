begin transaction read only;

with expected_functions(signature, service_allowed, definer_required) as (
  values
    (
      'public.get_rollover_finalization_evidence(integer,text,text,text)',
      true, true
    ),
    (
      'public.register_verified_next_fantasy_season(integer,text,integer,text,text,text,text,text,timestamptz,boolean,boolean,boolean)',
      true, true
    ),
    (
      'public.register_next_fantasy_season(integer,text,integer,text,text,text,timestamptz)',
      false, true
    ),
    (
      'public.register_annual_award_review(text,uuid,text,integer,text,text,jsonb)',
      true, true
    ),
    (
      'public.get_registered_annual_award_review(integer,text,text)',
      true, true
    ),
    (
      'public.approve_registered_annual_awards(integer,text,text,text)',
      true, true
    ),
    (
      'public.publish_registered_annual_awards(integer,text,text,text)',
      true, true
    ),
    (
      'public.valid_annual_award_review_snapshot(integer,jsonb)',
      false, false
    ),
    (
      'public.register_documentary_private_review(text,uuid,text,integer,integer,text,text,text,bigint,numeric,timestamptz,text)',
      true, true
    ),
    (
      'public.get_documentary_final_review(integer,text,text)',
      true, true
    ),
    (
      'public.approve_registered_season_video(integer,integer,text,text,text,text)',
      true, true
    ),
    (
      'public.publish_registered_season_documentary(integer,text,text,text,text,text,text)',
      true, true
    ),
    (
      'public.get_published_season_documentary(integer,text,text,text,text)',
      true, true
    ),
    (
      'public.read_authorized_season_archive(integer,text)',
      true, true
    ),
    (
      'public.register_verified_season_video(integer,integer,text,text,text,numeric,timestamptz,text)',
      false, true
    ),
    (
      'public.approve_season_video_revision(integer,integer,text,text,text)',
      false, false
    ),
    (
      'public.season_archive_read(integer)',
      false, false
    ),
    (
      'public.season_archive_list()',
      false, false
    ),
    (
      'public.season_archive_write(jsonb,text)',
      false, false
    ),
    (
      'public.save_reviewed_newsletter_draft(integer,integer,date,text,text,jsonb)',
      true, false
    ),
    (
      'public.register_scheduled_newsletter(integer,integer,text,text,text,timestamptz,date)',
      true, false
    ),
    (
      'public.publish_verified_newsletter(integer,integer,text,text,timestamptz,jsonb,jsonb,text)',
      true, false
    ),
    (
      'public.record_newsletter_revision_approval(integer,integer,text,text,text)',
      true, false
    )
),

function_checks as (
  select
    'function:' || e.signature as check_id,
    case
      when p.oid is null then 'FAIL'
      when has_function_privilege(
        'anon', p.oid, 'EXECUTE'
      ) then 'FAIL'
      when has_function_privilege(
        'authenticated', p.oid, 'EXECUTE'
      ) then 'FAIL'
      when has_function_privilege(
        'service_role', p.oid, 'EXECUTE'
      ) is distinct from e.service_allowed then 'FAIL'
      when e.definer_required
        and p.prosecdef is not true then 'FAIL'
      when e.definer_required
        and not exists (
          select 1
          from unnest(
            coalesce(p.proconfig, array[]::text[])
          ) as config(value)
          where replace(config.value, ' ', '') =
            'search_path=pg_catalog,public'
        ) then 'FAIL'
      else 'PASS'
    end as status
  from expected_functions e
  left join pg_proc p
    on p.oid = to_regprocedure(e.signature)
),

expected_tables(table_name, restrict_service_writes) as (
  values
    ('season_archives', true),
    ('season_archive_managers', true),
    ('season_archive_weeks', true),
    ('season_archive_weekly_trophies', true),
    ('season_archive_awards', true),
    ('season_archive_award_recipients', true),
    ('season_archive_superlatives', true),
    ('season_archive_events', true),
    ('career_record_snapshots', true),
    ('fantasy_season_registry', true),
    ('fantasy_season_transitions', true),
    ('annual_award_editions', true),
    ('season_video_reviews', true),
    ('documentary_storage_registry', true),
    ('commissioner_approval_tasks', false),
    ('historical_finale_executions', false),
    ('newsletter_week_evidence', false),
    ('newsletter_generation_receipts', false),
    ('newsletter_execution_records', false)
),

table_checks as (
  select
    'table:' || e.table_name as check_id,
    case
      when c.oid is null then 'FAIL'
      when c.relkind not in ('r', 'p') then 'FAIL'
      when c.relrowsecurity is not true then 'FAIL'
      when has_table_privilege(
        'anon', c.oid,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'
      ) then 'FAIL'
      when has_table_privilege(
        'authenticated', c.oid,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'
      ) then 'FAIL'
      when has_any_column_privilege(
        'anon', c.oid,
        'SELECT,INSERT,UPDATE,REFERENCES'
      ) then 'FAIL'
      when has_any_column_privilege(
        'authenticated', c.oid,
        'SELECT,INSERT,UPDATE,REFERENCES'
      ) then 'FAIL'
      when e.restrict_service_writes
        and has_table_privilege(
          'service_role', c.oid,
          'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'
        ) then 'FAIL'
      when e.restrict_service_writes
        and has_any_column_privilege(
          'service_role', c.oid,
          'INSERT,UPDATE,REFERENCES'
        ) then 'FAIL'
      else 'PASS'
    end as status
  from expected_tables e
  left join pg_class c
    on c.oid = to_regclass('public.' || e.table_name)
),

expected_indexes(index_name) as (
  values
    ('season_archives_one_published_revision'),
    ('season_archive_unique_award_recipient'),
    ('career_record_single_published_snapshot'),
    ('fantasy_single_active_season'),
    ('annual_award_one_published_edition'),
    ('annual_award_approval_task_identity'),
    ('annual_award_approval_revision_identity'),
    ('documentary_storage_one_published_per_season'),
    ('season_video_approval_task_identity'),
    ('commissioner_one_pending_revision'),
    ('historical_finale_single_documentary_execution'),
    ('historical_finale_single_season_action'),
    ('newsletter_unique_scheduled_delivery')
),

index_checks as (
  select
    'index:' || e.index_name as check_id,
    case
      when i.indexrelid is null then 'FAIL'
      when i.indisunique is not true then 'FAIL'
      when i.indisvalid is not true then 'FAIL'
      when i.indisready is not true then 'FAIL'
      else 'PASS'
    end as status
  from expected_indexes e
  left join pg_index i
    on i.indexrelid =
      to_regclass('public.' || e.index_name)
),

expected_triggers(table_name, trigger_name) as (
  values
    (
      'documentary_storage_registry',
      'protect_documentary_storage_revision_trigger'
    ),
    (
      'season_video_reviews',
      'synchronize_documentary_storage_approval_trigger'
    )
),

trigger_checks as (
  select
    'trigger:' || e.trigger_name as check_id,
    case
      when t.oid is null then 'FAIL'
      when t.tgenabled not in ('O', 'A') then 'FAIL'
      else 'PASS'
    end as status
  from expected_triggers e
  left join pg_trigger t
    on t.tgrelid = to_regclass(
      'public.' || e.table_name
    )
    and t.tgname = e.trigger_name
    and not t.tgisinternal
),

expected_columns(table_name, column_name) as (
  values
    ('annual_award_editions', 'source_fingerprint'),
    ('annual_award_editions', 'approval_revision'),
    ('annual_award_editions', 'approval_task_key'),
    ('annual_award_editions', 'review_snapshot'),
    ('newsletter_week_evidence', 'source_payload'),
    ('newsletter_generation_receipts', 'draft_snapshot'),
    ('newsletter_execution_records', 'scheduled_delivery_date')
),

column_checks as (
  select
    'column:' || e.table_name || '.' ||
      e.column_name as check_id,
    case
      when a.attnum is null then 'FAIL'
      else 'PASS'
    end as status
  from expected_columns e
  left join pg_attribute a
    on a.attrelid = to_regclass(
      'public.' || e.table_name
    )
    and a.attname = e.column_name
    and a.attnum > 0
    and not a.attisdropped
)

select check_id, status
from (
  select * from function_checks
  union all
  select * from table_checks
  union all
  select * from index_checks
  union all
  select * from trigger_checks
  union all
  select * from column_checks
) checks
order by
  case when status = 'FAIL' then 0 else 1 end,
  check_id;

rollback;