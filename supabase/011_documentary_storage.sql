begin;

create table if not exists
public.documentary_storage_registry (
    season integer not null,

    revision integer not null,

    source_fingerprint text not null,

    video_fingerprint text not null,

    object_path text not null,

    byte_length bigint not null,

    content_type text not null
        default 'video/mp4',

    status text not null
        default 'draft',

    media_verified boolean not null
        default false,

    final_approval_fingerprint text,

    publication_authorized boolean not null
        default false,

    created_at timestamptz not null
        default now(),

    published_at timestamptz,

    primary key (
        season,
        revision
    ),

    unique (
        object_path
    ),

    constraint documentary_storage_season_check
        check (
            season between 2020 and 2100
        ),

    constraint documentary_storage_revision_check
        check (
            revision >= 1
        ),

    constraint documentary_storage_source_check
        check (
            source_fingerprint ~ '^[a-f0-9]{64}$'
        ),

    constraint documentary_storage_video_check
        check (
            video_fingerprint ~ '^[a-f0-9]{64}$'
        ),

    constraint documentary_storage_path_check
        check (
            object_path =
                season::text
                || '/revision-'
                || revision::text
                || '/'
                || video_fingerprint
                || '.mp4'
        ),

    constraint documentary_storage_size_check
        check (
            byte_length > 0
            and byte_length <= 262144000
        ),

    constraint documentary_storage_content_type_check
        check (
            content_type = 'video/mp4'
        ),

    constraint documentary_storage_status_check
        check (
            status in (
                'draft',
                'verified',
                'approved',
                'published',
                'superseded'
            )
        ),

    constraint documentary_storage_approval_check
        check (
            final_approval_fingerprint is null
            or final_approval_fingerprint =
                video_fingerprint
        ),

    constraint documentary_storage_verification_check
        check (
            status not in (
                'verified',
                'approved',
                'published'
            )
            or media_verified = true
        ),

    constraint documentary_storage_final_approval_check
        check (
            status not in (
                'approved',
                'published'
            )
            or (
                final_approval_fingerprint is not null
                and final_approval_fingerprint =
                    video_fingerprint
            )
        ),

    constraint documentary_storage_publication_check
        check (
            (
                status = 'published'
                and media_verified = true
                and publication_authorized = true
                and final_approval_fingerprint is not null
                and final_approval_fingerprint =
                    video_fingerprint
                and published_at is not null
            )
            or (
                status = 'superseded'
            )
            or (
                status not in (
                    'published',
                    'superseded'
                )
                and published_at is null
            )
        )
);

create unique index if not exists
documentary_storage_one_published_per_season
on public.documentary_storage_registry (
    season
)
where status = 'published';

alter table
public.documentary_storage_registry
enable row level security;

revoke all privileges
on table public.documentary_storage_registry
from public, anon, authenticated, service_role;

create or replace function
public.protect_documentary_storage_revision()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
    if tg_op = 'DELETE' then
        if old.status in (
            'published',
            'superseded'
        ) then
            raise exception
                'Published or superseded documentary revisions cannot be deleted.';
        end if;

        return old;
    end if;

    if old.status in (
        'published',
        'superseded'
    ) then
        raise exception
            'Published or superseded documentary revisions cannot be modified.';
    end if;

    if new.season is distinct from old.season
        or new.revision is distinct from old.revision
        or new.source_fingerprint is distinct from old.source_fingerprint
        or new.video_fingerprint is distinct from old.video_fingerprint
        or new.object_path is distinct from old.object_path
        or new.byte_length is distinct from old.byte_length
        or new.content_type is distinct from old.content_type
        or new.created_at is distinct from old.created_at
    then
        raise exception
            'Documentary storage identity cannot be changed.';
    end if;

    return new;
end;
$$;

revoke all privileges
on function
public.protect_documentary_storage_revision()
from public, anon, authenticated, service_role;

drop trigger if exists
protect_documentary_storage_revision_trigger
on public.documentary_storage_registry;

create trigger
protect_documentary_storage_revision_trigger
before update or delete
on public.documentary_storage_registry
for each row
execute function
public.protect_documentary_storage_revision();

commit;