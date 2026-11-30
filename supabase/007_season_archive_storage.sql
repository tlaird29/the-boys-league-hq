begin;

create table if not exists public.season_archives (
  id uuid primary key default gen_random_uuid(),

  season_year integer not null
    check (season_year between 2020 and 2100),

  revision integer not null
    check (revision >= 1),

  schema_version text not null
    check (schema_version = '1.0.0'),

  source_fingerprint text not null
    check (
      source_fingerprint ~ '^[a-f0-9]{64}$'
    ),

  status text not null default 'draft'
    check (
      status in (
        'draft',
        'verified',
        'published',
        'superseded'
      )
    ),

  season_complete boolean not null
    check (season_complete = true),

  historical_coverage_verified boolean not null
    check (historical_coverage_verified = true),

  standings_verified boolean not null
    check (standings_verified = true),

  player_coverage_verified boolean not null
    default false,

  source_access_authorized boolean not null
    check (source_access_authorized = true),

  retention_authorized boolean not null
    check (retention_authorized = true),

  authorization_evidence text not null
    check (length(btrim(authorization_evidence)) > 0),

  commissioner_approved boolean not null
    default false,

  start_week integer not null
    check (start_week between 1 and 18),

  regular_season_end_week integer not null,

  championship_week integer not null,

  participant_count integer not null
    check (
      participant_count >= 8
      and participant_count % 2 = 0
    ),

  regular_season_matchups integer not null
    check (regular_season_matchups > 0),

  playoff_matchups integer not null
    check (playoff_matchups > 0),

  total_matchups integer not null,

  summary jsonb not null default '{}'::jsonb
    check (jsonb_typeof(summary) = 'object'),

  created_at timestamptz not null default now(),

  verified_at timestamptz,

  published_at timestamptz,

  superseded_at timestamptz,

  unique (season_year, revision),

  unique (season_year, source_fingerprint),

  check (
    regular_season_end_week >= start_week
  ),

  check (
    championship_week =
      regular_season_end_week + 3
  ),

  check (
    championship_week <=
      case
        when season_year = 2020 then 17
        else 18
      end
  ),

  check (
    total_matchups =
      regular_season_matchups + playoff_matchups
  ),

  check (
    regular_season_matchups =
      (
        regular_season_end_week -
        start_week + 1
      ) * participant_count / 2
  ),

  check (playoff_matchups = 7),

  check (
    status = 'draft'
    or verified_at is not null
  ),

  check (
    status not in ('published', 'superseded')
    or (
      commissioner_approved = true
      and player_coverage_verified = true
      and published_at is not null
    )
  ),

  check (
    (status = 'superseded') =
      (superseded_at is not null)
  ),

  check (
    verified_at is null
    or verified_at >= created_at
  ),

  check (
    published_at is null
    or (
      verified_at is not null
      and published_at >= verified_at
    )
  ),

  check (
    superseded_at is null
    or (
      published_at is not null
      and superseded_at >= published_at
    )
  )
);

create unique index if not exists
  season_archives_one_published_revision
on public.season_archives (season_year)
where status = 'published';


-- Historical manager and team statistics.

create table if not exists
  public.season_archive_managers (

  archive_id uuid not null
    references public.season_archives(id)
    on delete restrict,

  manager_key text not null
    check (length(btrim(manager_key)) > 0),

  manager_name text not null
    check (length(btrim(manager_name)) > 0),

  team_name text not null
    check (length(btrim(team_name)) > 0),

  final_rank integer not null
    check (final_rank >= 1),

  championship_winner boolean not null
    default false,

  playoff_participant boolean not null
    default false,

  regular_season_statistics jsonb not null
    check (
      jsonb_typeof(
        regular_season_statistics
      ) = 'object'
    ),

  playoff_statistics jsonb not null
    check (
      jsonb_typeof(
        playoff_statistics
      ) = 'object'
    ),

  combined_statistics jsonb not null
    check (
      jsonb_typeof(
        combined_statistics
      ) = 'object'
    ),

  regular_season_goat_trophies integer not null
    check (regular_season_goat_trophies >= 0),

  regular_season_bum_trophies integer not null
    check (regular_season_bum_trophies >= 0),

  playoff_goat_trophies integer not null
    check (playoff_goat_trophies >= 0),

  playoff_bum_trophies integer not null
    check (playoff_bum_trophies >= 0),

  primary key (archive_id, manager_key),

  unique (archive_id, final_rank),

  check (
    championship_winner =
      (final_rank = 1)
  ),

  check (
    not championship_winner
    or playoff_participant
  )
);


-- Weekly highest and lowest team scores.

create table if not exists
  public.season_archive_weeks (

  archive_id uuid not null
    references public.season_archives(id)
    on delete restrict,

  week integer not null
    check (week between 1 and 18),

  is_playoffs boolean not null,

  team_count integer not null
    check (
      team_count >= 2
      and team_count % 2 = 0
    ),

  highest_score numeric(12,2) not null,

  lowest_score numeric(12,2) not null,

  primary key (archive_id, week),

  check (highest_score >= lowest_score)
);


-- Weekly GOAT and BUM recipients.
-- Multiple recipients are allowed for tied scores.

create table if not exists
  public.season_archive_weekly_trophies (

  archive_id uuid not null,

  week integer not null,

  trophy_type text not null
    check (trophy_type in ('goat', 'bum')),

  manager_key text not null,

  team_name text not null
    check (length(btrim(team_name)) > 0),

  score numeric(12,2) not null,

  primary key (
    archive_id,
    week,
    trophy_type,
    manager_key
  ),

  foreign key (archive_id, week)
    references public.season_archive_weeks(
      archive_id,
      week
    )
    on delete restrict,

  foreign key (archive_id, manager_key)
    references public.season_archive_managers(
      archive_id,
      manager_key
    )
    on delete restrict
);


-- Annual award definitions and review status.

create table if not exists
  public.season_archive_awards (

  archive_id uuid not null
    references public.season_archives(id)
    on delete restrict,

  award_key text not null,

  award_name text not null
    check (length(btrim(award_name)) > 0),

  award_group text not null
    check (award_group in ('honors', 'shame')),

  selection_method text not null
    check (
      selection_method in (
        'automatic',
        'review'
      )
    ),

  status text not null
    check (
      status in (
        'calculated',
        'awaiting-review',
        'approved'
      )
    ),

  explanation text not null
    check (length(btrim(explanation)) > 0),

  primary key (archive_id, award_key),

  check (
    (
      selection_method = 'automatic'
      and status = 'calculated'
    )
    or
    (
      selection_method = 'review'
      and status in (
        'awaiting-review',
        'approved'
      )
    )
  ),

  check (
    award_key not in (
      'goat-of-year',
      'bum-of-year'
    )
    or selection_method = 'automatic'
  )
);


-- Separate recipients support shared annual awards.

create table if not exists
  public.season_archive_award_recipients (

  archive_id uuid not null,

  award_key text not null,

  recipient_key text not null
    check (length(btrim(recipient_key)) > 0),

  manager_key text not null,

  team_name text not null
    check (length(btrim(team_name)) > 0),

  player_name text,

  award_value numeric(14,4),

  award_unit text,

  week integer
    check (week between 1 and 18),

  evidence text not null
    check (length(btrim(evidence)) > 0),

  primary key (
    archive_id,
    award_key,
    recipient_key
  ),

  foreign key (archive_id, award_key)
    references public.season_archive_awards(
      archive_id,
      award_key
    )
    on delete restrict,

  foreign key (archive_id, manager_key)
    references public.season_archive_managers(
      archive_id,
      manager_key
    )
    on delete restrict,

  check (
    award_key not in (
      'goat-of-year',
      'bum-of-year'
    )
    or (
      player_name is null
      and award_unit is not null
      and award_unit = 'trophies'
      and award_value is not null
      and award_value > 0
      and award_value = trunc(award_value)
    )
  )
);

create unique index if not exists
  season_archive_unique_award_recipient
on public.season_archive_award_recipients (
  archive_id,
  award_key,
  manager_key,
  lower(btrim(coalesce(player_name, '')))
);


-- Manager and player statistical recognitions.

create table if not exists
  public.season_archive_superlatives (

  archive_id uuid not null
    references public.season_archives(id)
    on delete restrict,

  category text not null
    check (category in ('manager', 'player')),

  superlative_key text not null,

  superlative_name text not null
    check (
      length(btrim(superlative_name)) > 0
    ),

  description text not null,

  unit text not null,

  scope text not null
    check (
      scope in (
        'regular-season',
        'playoffs',
        'combined'
      )
    ),

  status text not null
    check (
      status in (
        'calculated',
        'unavailable'
      )
    ),

  winners jsonb not null default '[]'::jsonb,

  primary key (
    archive_id,
    category,
    superlative_key
  ),

  check (jsonb_typeof(winners) = 'array'),

  check (
    (
      status = 'calculated'
      and jsonb_array_length(winners) > 0
    )
    or
    (
      status = 'unavailable'
      and jsonb_array_length(winners) = 0
    )
  )
);


-- Permanent archive audit history.

create table if not exists
  public.season_archive_events (

  id uuid primary key default gen_random_uuid(),

  archive_id uuid not null
    references public.season_archives(id)
    on delete restrict,

  event_type text not null
    check (
      event_type in (
        'created',
        'verified',
        'reviewed',
        'published',
        'superseded',
        'validation-failed'
      )
    ),

  actor_reference text not null
    check (
      length(btrim(actor_reference)) > 0
    ),

  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object'),

  created_at timestamptz not null default now()
);

create index if not exists
  season_archive_events_lookup
on public.season_archive_events (
  archive_id,
  created_at
);


-- Enable RLS and disable all application access.
-- No production policies are created in this batch.

alter table public.season_archives
  enable row level security;

alter table public.season_archive_managers
  enable row level security;

alter table public.season_archive_weeks
  enable row level security;

alter table public.season_archive_weekly_trophies
  enable row level security;

alter table public.season_archive_awards
  enable row level security;

alter table public.season_archive_award_recipients
  enable row level security;

alter table public.season_archive_superlatives
  enable row level security;

alter table public.season_archive_events
  enable row level security;

revoke all on table
  public.season_archives,
  public.season_archive_managers,
  public.season_archive_weeks,
  public.season_archive_weekly_trophies,
  public.season_archive_awards,
  public.season_archive_award_recipients,
  public.season_archive_superlatives,
  public.season_archive_events
from public, anon, authenticated, service_role;

commit;v