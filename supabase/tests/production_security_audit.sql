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
        ('season_archive_events')
)

select
    e.table_name,

    c.oid is not null
        as table_exists,

    coalesce(
        c.relrowsecurity,
        false
    ) as rls_enabled,

    case
        when c.oid is not null then
            has_table_privilege(
                'anon',
                c.oid,
                'SELECT'
            )
    end as anon_can_read,

    case
        when c.oid is not null then
            has_table_privilege(
                'authenticated',
                c.oid,
                'SELECT'
            )
    end as authenticated_can_read,

    case
        when c.oid is not null then
            has_table_privilege(
                'service_role',
                c.oid,
                'SELECT'
            )
    end as service_role_can_read,

    case
        when c.oid is not null then
            has_table_privilege(
                'service_role',
                c.oid,
                'INSERT'
            )
    end as service_role_can_insert,

    case
        when c.oid is not null then
            has_table_privilege(
                'service_role',
                c.oid,
                'UPDATE'
            )
    end as service_role_can_update,

    case
        when c.oid is not null then
            has_table_privilege(
                'service_role',
                c.oid,
                'DELETE'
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
-- Protected production functions.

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
        ('protect_documentary_storage_revision')
)

select
    e.function_name,

    p.oid is not null
        as function_exists,

    case
        when p.oid is not null then
            pg_get_function_identity_arguments(
                p.oid
            )
    end as function_arguments,

    p.prosecdef
        as security_definer,

    case
        when p.oid is not null then
            has_function_privilege(
                'anon',
                p.oid,
                'EXECUTE'
            )
    end as anon_can_execute,

    case
        when p.oid is not null then
            has_function_privilege(
                'authenticated',
                p.oid,
                'EXECUTE'
            )
    end as authenticated_can_execute,

    case
        when p.oid is not null then
            has_function_privilege(
                'service_role',
                p.oid,
                'EXECUTE'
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
        ('documentary_storage_one_published_per_season')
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
-- Documentary revision protection.

select
    c.relname as table_name,

    t.tgname as trigger_name,

    t.tgenabled as trigger_enabled

from pg_trigger t

join pg_class c
    on c.oid = t.tgrelid

join pg_namespace n
    on n.oid = c.relnamespace

where n.nspname = 'public'

and c.relname =
    'documentary_storage_registry'

and t.tgname =
    'protect_documentary_storage_revision_trigger'

and not t.tgisinternal;


-- REPORT 5
-- Additional public-schema RLS inventory.

select
    c.relname as table_name,

    c.relrowsecurity
        as rls_enabled,

    has_table_privilege(
        'anon',
        c.oid,
        'SELECT'
    ) as anon_can_read,

    has_table_privilege(
        'anon',
        c.oid,
        'INSERT'
    ) as anon_can_insert,

    has_table_privilege(
        'anon',
        c.oid,
        'UPDATE'
    ) as anon_can_update,

    has_table_privilege(
        'anon',
        c.oid,
        'DELETE'
    ) as anon_can_delete

from pg_class c

join pg_namespace n
    on n.oid = c.relnamespace

where n.nspname = 'public'

and c.relkind in ('r', 'p')

order by c.relname;


rollback;