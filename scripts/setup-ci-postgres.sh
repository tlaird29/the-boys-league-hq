#!/usr/bin/env bash
set -euo pipefail

if [[ "${GITHUB_ACTIONS:-}" != "true" ]]; then
  echo "This script is restricted to GitHub Actions."
  exit 1
fi

version="${CI_POSTGRES_VERSION:?Missing PostgreSQL version}"
database="${CI_POSTGRES_DATABASE:?Missing database name}"
password="${CI_POSTGRES_PASSWORD:?Missing test password}"

case "$version" in
  15|16) ;;
  *) echo "Unsupported PostgreSQL version"; exit 1 ;;
esac

if [[ ! "$database" =~ ^[A-Za-z0-9_]+$ ]]; then
  echo "Invalid test database name."
  exit 1
fi

bin="/usr/lib/postgresql/$version/bin"

if [[ ! -x "$bin/initdb" || ! -x "$bin/psql" ]]; then
  sudo apt-get update
  sudo apt-get install -y     "postgresql-$version"     "postgresql-client-$version"
fi

sudo systemctl stop postgresql.service

if pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; then
  echo "Unexpected database already listening on port 5432."
  exit 1
fi

workdir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/boys-postgres.XXXXXX")"

mkdir -p "$workdir/socket"
chmod 700 "$workdir"

password_file="$workdir/password"
printf '%s\n' "$password" > "$password_file"
chmod 600 "$password_file"

"$bin/initdb"   -D "$workdir/data"   --username=postgres   --pwfile="$password_file"   --auth-host=scram-sha-256   --auth-local=trust   --encoding=UTF8   --locale=C.UTF-8

rm -f "$password_file"

"$bin/pg_ctl"   -D "$workdir/data"   -l "$workdir/postgresql.log"   -o "-h 127.0.0.1 -p 5432 -k $workdir/socket"   -w start

export PGPASSWORD="$password"

"$bin/createdb"   --host=127.0.0.1   --port=5432   --username=postgres   "$database"

"$bin/psql"   --host=127.0.0.1   --port=5432   --username=postgres   --dbname="$database"   -v ON_ERROR_STOP=1   -c "SELECT current_database(), current_user, version();"

echo "Isolated PostgreSQL test database is ready."
echo "Production database connections: 0"
