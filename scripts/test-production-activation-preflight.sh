#!/usr/bin/env bash
set -euo pipefail

if [[ "${GITHUB_ACTIONS:-}" != "true" ]]; then
  echo "This test may only run in GitHub Actions."
  exit 1
fi

if [[ "${PGHOST:-}" != "localhost" ||
      "${PGDATABASE:-}" != "production_activation_ci" ||
      "${PGUSER:-}" != "postgres" ]]; then
  echo "Unexpected database configuration."
  exit 1
fi

PSQL=(
  psql
  -X
  -v ON_ERROR_STOP=1
)

AUDIT="supabase/tests/production_activation_preflight.sql"

run_audit() {
  "${PSQL[@]}" \
    -qAt \
    -F '|' \
    -f "$AUDIT"
}

assert_all_pass() {

  local report="$1"

  printf '%s\n' "$report"

  printf '%s\n' "$report" |
    awk -F '|' '
      NF != 2 || $2 != "PASS" {
        invalid = 1
      }
      END {
        if (invalid || NR != 64) {
          exit 1
        }
      }
    '
}

echo "Preparing isolated database roles."

"${PSQL[@]}" <<'SQL'

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

-- Simulated existing newsletter infrastructure.
-- No real newsletter data is inserted.

create table public.weekly_newsletter_drafts (
  id text primary key
    default gen_random_uuid()::text,
  year integer not null,
  week integer not null,
  status text not null,
  sections jsonb not null,
  history jsonb not null,
  updated_at timestamptz not null,
  published_at timestamptz,
  unique(year, week)
);

alter table public.weekly_newsletter_drafts
enable row level security;

revoke all
on public.weekly_newsletter_drafts
from public, anon, authenticated;

grant select, insert, update
on public.weekly_newsletter_drafts
to service_role;

SQL

echo "Verifying missing migrations cannot pass."

MISSING_REPORT="$(run_audit)"

grep -Fxq \
  'table:annual_award_editions|FAIL' \
  <<< "$MISSING_REPORT"

grep -Fxq \
  'function:public.read_authorized_season_archive(integer,text)|FAIL' \
  <<< "$MISSING_REPORT"

echo "PASS: Missing production dependencies detected."

echo "Applying integrated database migrations."

MIGRATIONS=(

  "supabase/007_season_archive_storage.sql"

  "supabase/008_season_archive_atomic_writer.sql"

  "supabase/009_season_archive_reader.sql"

  "supabase/010_season_archive_recipient_identity.sql"

  "supabase/011_documentary_storage.sql"

  "supabase/migrations/202612070001_career_record_snapshots.sql"

  "supabase/migrations/202612090010_newsletter_execution_records.sql"

  "supabase/migrations/202612090011_newsletter_atomic_publication.sql"

  "supabase/migrations/202612090014_season_video_reviews.sql"

  "supabase/migrations/202612090015_commissioner_approval_queue.sql"

  "supabase/migrations/202612090016_automatic_season_registry.sql"

  "supabase/migrations/202612100017_newsletter_delivery_schedule.sql"

  "supabase/migrations/202612110001_annual_award_editions.sql"

  "supabase/migrations/202612140001_historical_finale_execution.sql"

  "supabase/migrations/202612150001_newsletter_week_evidence.sql"

  "supabase/migrations/202612150002_newsletter_integration.sql"

  "supabase/migrations/202612160001_documentary_approval_integration.sql"

  "supabase/migrations/202612160002_documentary_private_storage.sql"

  "supabase/migrations/202612160003_documentary_commissioner_review.sql"

  "supabase/migrations/202612160004_verified_season_rollover.sql"

  "supabase/migrations/202612160005_annual_award_approval_integration.sql"

  "supabase/migrations/202612160006_approved_finale_publication.sql"

  "supabase/migrations/202612160007_published_documentary_reader.sql"

)

for migration in "${MIGRATIONS[@]}"; do
  test -s "$migration"

  echo "Applying: $migration"

  "${PSQL[@]}" -f "$migration"
done

echo "Checking integrated production permissions."

INITIAL_REPORT="$(run_audit)"

assert_all_pass "$INITIAL_REPORT"

echo "PASS: All required security checks passed."

echo "Verifying unsafe permission changes are detected."

"${PSQL[@]}" <<'SQL'

grant execute
on function public.read_authorized_season_archive(
  integer, text
)
to anon;

alter table public.annual_award_editions
disable row level security;

grant update
on public.documentary_storage_registry
to service_role;

alter table public.season_video_reviews
disable trigger synchronize_documentary_storage_approval_trigger;

SQL

UNSAFE_REPORT="$(run_audit)"

grep -Fxq \
  'function:public.read_authorized_season_archive(integer,text)|FAIL' \
  <<< "$UNSAFE_REPORT"

grep -Fxq \
  'table:annual_award_editions|FAIL' \
  <<< "$UNSAFE_REPORT"

grep -Fxq \
  'table:documentary_storage_registry|FAIL' \
  <<< "$UNSAFE_REPORT"

grep -Fxq \
  'trigger:synchronize_documentary_storage_approval_trigger|FAIL' \
  <<< "$UNSAFE_REPORT"

echo "PASS: Anonymous archive access detected."
echo "PASS: Disabled row-level security detected."
echo "PASS: Direct documentary mutation detected."
echo "PASS: Disabled commissioner approval trigger detected."

echo "Restoring original security restrictions."

"${PSQL[@]}" <<'SQL'

revoke execute
on function public.read_authorized_season_archive(
  integer, text
)
from anon;

alter table public.annual_award_editions
enable row level security;

revoke update
on public.documentary_storage_registry
from service_role;

alter table public.season_video_reviews
enable trigger synchronize_documentary_storage_approval_trigger;

SQL

RESTORED_REPORT="$(run_audit)"

assert_all_pass "$RESTORED_REPORT"

echo "Running existing database regression tests."

REGRESSION_TESTS=(
  "supabase/tests/season_archive_reader_test.sql"
  "supabase/tests/verified_season_rollover_test.sql"
  "supabase/tests/approved_finale_publication_test.sql"
)

for regression in "${REGRESSION_TESTS[@]}"; do

  echo "Running: $regression"

  "${PSQL[@]}" -f "$regression"

done

FINAL_REPORT="$(run_audit)"

assert_all_pass "$FINAL_REPORT"

echo "SUCCESS: Integrated database activation preflight passed."
echo "Production activation remains disabled."
echo "Historical newsletters generated: 0."
echo "Production database connections: 0."
echo "Production spending: 0."