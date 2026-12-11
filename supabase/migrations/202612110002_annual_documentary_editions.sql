create table if not exists public.annual_documentary_editions (
  season integer not null
    check (season between 2020 and 2100),

  revision integer not null
    check (revision > 0),

  award_revision integer not null
    check (award_revision > 0),

  status text not null
    check (
      status in (
        'awaiting-review',
        'approved',
        'published',
        'superseded'
      )
    ),

  authorization_reference text not null
    check (length(trim(authorization_reference)) > 0),

  documentary_payload jsonb not null
    check (jsonb_typeof(documentary_payload) = 'object'),

  asset_payload jsonb,

  approved_by text,

  approved_at timestamptz,

  published_at timestamptz,

  created_at timestamptz
    not null default now(),

  primary key (season, revision),

  foreign key (season, award_revision)
    references public.annual_award_editions (
      season,
      revision
    ),

  constraint documentary_approval_required
    check (
      status not in ('approved', 'published')
      or (
        approved_by is not null
        and length(trim(approved_by)) > 0
        and approved_at is not null
      )
    ),

  constraint documentary_publication_required
    check (
      status <> 'published'
      or (
        published_at is not null
        and published_at >= approved_at
        and asset_payload is not null
        and jsonb_typeof(asset_payload) = 'object'
      )
    )
);

create unique index if not exists
  annual_documentary_one_published_edition
on public.annual_documentary_editions (season)
where status = 'published';

alter table public.annual_documentary_editions
  enable row level security;

revoke all
on public.annual_documentary_editions
from public, anon, authenticated;

grant select, insert, update
on public.annual_documentary_editions
to service_role;

comment on table public.annual_documentary_editions is
  'Private documentary revisions linked to approved annual award editions.';
