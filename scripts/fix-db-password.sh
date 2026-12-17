#!/usr/bin/env bash
# Non-destructive fix for: "password authentication failed for user flowdesk".
#
# Root cause: POSTGRES_PASSWORD in docker-compose.yml is only applied the FIRST time the
# data volume is initialised. If the volume was created with an earlier password, changing
# the compose file / .env afterwards has no effect and the app's DATABASE_URL is rejected.
#
# This sets the role's password to the one in your configuration by connecting over the
# container's local socket (trusted inside the official image), so the old password is not
# needed and NO DATA IS DELETED. Never use `docker compose down -v` for this.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] && set -a && . ./.env && set +a
USER_NAME="${POSTGRES_USER:-flowdesk}"
DB_NAME="${POSTGRES_DB:-flowdesk}"
NEW_PASSWORD="${POSTGRES_PASSWORD:-flowdesk_dev_password}"

docker compose up -d postgres
until docker compose exec -T postgres pg_isready -U "$USER_NAME" -d "$DB_NAME" >/dev/null 2>&1; do sleep 1; done

# Pass the password via psql variable so special characters are quoted safely.
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U "$USER_NAME" -d "$DB_NAME" \
  -v pw="$NEW_PASSWORD" -v usr="$USER_NAME" <<'SQL'
SELECT format('ALTER ROLE %I WITH PASSWORD %L', :'usr', :'pw') \gexec
SQL

echo "Password for role '$USER_NAME' updated. Verifying over TCP..."
PGPASSWORD="$NEW_PASSWORD" docker compose exec -T -e PGPASSWORD postgres \
  psql -h 127.0.0.1 -U "$USER_NAME" -d "$DB_NAME" -tc "select 'ok: connected as ' || current_user"
