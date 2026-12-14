
begin;

create table if not exists
public.blti_verified_hub_identities (
  season integer not null
    check (season between 2020 and 2100),

  league_key text not null
    check (
      length(trim(league_key))
        between 1 and 200
    ),

  league_player_id text not null
    check (
      length(trim(league_player_id))
        between 1 and 200
    ),

  valuation_player_id text not null
    check (
      length(trim(valuation_player_id))
        between 1 and 200
    ),

  authorization_reference text not null
    check (
      length(trim(authorization_reference))
        between 1 and 500
    ),

  evidence_reference text not null
    check (
      length(trim(evidence_reference))
        between 1 and 500
    ),

  verified boolean not null default false,

  verified_at timestamptz,

  created_at timestamptz not null
    default now(),

  updated_at timestamptz not null
    default now(),

  primary key (
    season,
    league_key,
    league_player_id
  ),

  unique (
    season,
    league_key,
    valuation_player_id
  ),

  check (
    verified = false
    or verified_at is not null
  )
);

alter table
  public.blti_verified_hub_identities
  enable row level security;

revoke all on table
  public.blti_verified_hub_identities
  from public;

revoke all on table
  public.blti_verified_hub_identities
  from anon;

revoke all on table
  public.blti_verified_hub_identities
  from authenticated;

grant select, insert, update, delete
  on table
  public.blti_verified_hub_identities
  to service_role;

create index if not exists
  blti_verified_hub_identity_lookup
  on public.blti_verified_hub_identities (
    season,
    league_key,
    authorization_reference
  )
  where verified = true;

commit;
