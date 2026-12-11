create table if not exists public.annual_award_editions (
  season integer not null
    check (season between 2020 and 2100),

  revision integer not null
    check (revision > 0),

  status text not null
    check (
      status in (
        'awaiting-review',
        'approved',
        'published',
        'superseded'
      )
    ),

  source text not null
    check (source = 'yahoo'),

  authorization_reference text not null
    check (length(trim(authorization_reference)) > 0),

  historical_coverage_verified boolean
    not null default false,

  season_complete boolean
    not null default false,

  review_payload jsonb not null
    check (jsonb_typeof(review_payload) = 'object'),

  approved_by text,

  approved_at timestamptz,

  published_at timestamptz,

  created_at timestamptz
    not null default now(),

  primary key (season, revision),

  constraint annual_award_approval_required
    check (
      status not in ('approved', 'published')
      or (
        approved_by is not null
        and length(trim(approved_by)) > 0
        and approved_at is not null
        and season_complete = true
        and historical_coverage_verified = true
      )
    ),

  constraint annual_award_publication_required
    check (
      status <> 'published'
      or (
        published_at is not null
        and published_at >= approved_at
      )
    )
);

create unique index if not exists
  annual_award_one_published_edition
on public.annual_award_editions (season)
where status = 'published';

create index if not exists
  annual_award_editions_status_index
on public.annual_award_editions (
  status,
  season desc,
  revision desc
);

alter table public.annual_award_editions
  enable row level security;

revoke all
on public.annual_award_editions
from public, anon, authenticated;

grant select, insert, update
on public.annual_award_editions
to service_role;

comment on table public.annual_award_editions is
  'Private annual award revisions. Publication requires verified historical evidence, commissioner approval and provider authorization.';
