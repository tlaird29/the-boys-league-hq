
create table if not exists public.season_video_reviews (
  season integer not null
    check (season between 2020 and 2100),

  revision integer not null
    check (revision >= 1),

  source_fingerprint text not null
    check (
      source_fingerprint ~ '^[a-f0-9]{64}$'
    ),

  video_fingerprint text not null
    check (
      video_fingerprint ~ '^[a-f0-9]{64}$'
    ),

  storage_path text not null
    check (
      length(trim(storage_path)) > 0
    ),

  duration_seconds numeric not null
    check (
      duration_seconds between 115 and 125
    ),

  inspection_passed boolean not null
    default false,

  factual_review_passed boolean not null
    default false,

  inspected_at timestamptz not null,

  approved_by text,

  approved_at timestamptz,

  published_at timestamptz,

  created_at timestamptz not null
    default now(),

  primary key (season, revision),

  constraint season_video_approval_complete
    check (
      (
        approved_by is null
        and approved_at is null
      )
      or (
        approved_by is not null
        and length(trim(approved_by)) > 0
        and approved_at is not null
        and approved_at >= inspected_at
        and inspection_passed
        and factual_review_passed
      )
    ),

  constraint season_video_publication_approved
    check (
      published_at is null
      or (
        approved_at is not null
        and published_at >= approved_at
      )
    )
);

alter table public.season_video_reviews
  enable row level security;

revoke all
on public.season_video_reviews
from public, anon, authenticated, service_role;

grant select, insert
on public.season_video_reviews
to service_role;

create or replace function
public.approve_season_video_revision(
  p_season integer,
  p_revision integer,
  p_source_fingerprint text,
  p_video_fingerprint text,
  p_commissioner_id text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  affected integer;
begin
  if p_commissioner_id is null
    or length(trim(p_commissioner_id)) = 0
  then
    return false;
  end if;

  update public.season_video_reviews
  set
    approved_by = p_commissioner_id,
    approved_at = now()
  where
    season = p_season
    and revision = p_revision
    and source_fingerprint =
      p_source_fingerprint
    and video_fingerprint =
      p_video_fingerprint
    and inspection_passed = true
    and factual_review_passed = true
    and inspected_at <= now()
    and approved_at is null
    and published_at is null
    and not exists (
      select 1
      from public.season_video_reviews newer
      where newer.season = p_season
        and newer.revision > p_revision
    );

  get diagnostics affected = row_count;

  return affected = 1;
end;
$$;

revoke all
on function public.approve_season_video_revision(
  integer, integer, text, text, text
)
from public, anon, authenticated;

grant execute
on function public.approve_season_video_revision(
  integer, integer, text, text, text
)
to service_role;
