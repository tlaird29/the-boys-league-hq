begin;

alter table public.yahoo_connections
    enable row level security;

revoke all privileges
    on table public.yahoo_connections
    from public, anon, authenticated;

grant select, insert, update, delete
    on table public.yahoo_connections
    to service_role;

do $$
declare
    role_name text;
    permission_name text;
begin
    foreach role_name in array
        array['anon', 'authenticated']
    loop
        foreach permission_name in array
            array[
                'SELECT',
                'INSERT',
                'UPDATE',
                'DELETE',
                'TRUNCATE',
                'REFERENCES',
                'TRIGGER'
            ]
        loop
            if has_table_privilege(
                role_name,
                'public.yahoo_connections',
                permission_name
            ) then
                raise exception
                    'Unexpected Yahoo connection permission: % %',
                    role_name,
                    permission_name;
            end if;
        end loop;
    end loop;

    foreach permission_name in array
        array[
            'SELECT',
            'INSERT',
            'UPDATE',
            'DELETE'
        ]
    loop
        if not has_table_privilege(
            'service_role',
            'public.yahoo_connections',
            permission_name
        ) then
            raise exception
                'Missing required service-role permission: %',
                permission_name;
        end if;
    end loop;
end;
$$;

commit;