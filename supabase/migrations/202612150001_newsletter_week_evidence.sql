
create table if not exists public.newsletter_week_evidence (
  scheduled_edition_date date primary key,

  season integer not null
    check (season between 2020 and 2100),

  week integer not null
    check (week between 1 and 20),

  source_reference text not null
    check (
      length(trim(source_reference))
      between 1 and 200
    ),

  authorization_reference text not null
    check (
      length(trim(authorization_reference))
      between 1 and 200
    ),

  source_verified boolean not null default false,

  scoring_final boolean not null default false,

  season_active boolean not null default false,

  retrieved_at timestamptz not null,

  created_at timestamptz not null default now(),

  unique (season, week),

  check (
    extract(isodow from scheduled_edition_date) = 3
  )
);

alter table public.newsletter_week_evidence
  enable row level security;

revoke all
  on public.newsletter_week_evidence
  from public, anon, authenticated;

grant select, insert, update
  on public.newsletter_week_evidence
  to service_role;
