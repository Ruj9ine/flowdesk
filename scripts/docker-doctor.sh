#!/usr/bin/env bash
# Read-only diagnosis of the local Docker/PostgreSQL setup. Changes nothing, deletes nothing.
cd "$(dirname "$0")/.."
ok(){ echo "  [ok]   $*"; }; bad(){ echo "  [FAIL] $*"; FAILED=1; }; FAILED=0
[ -f .env ] && set -a && . ./.env && set +a
PORT="${POSTGRES_PORT:-5432}"; USER_NAME="${POSTGRES_USER:-flowdesk}"; DB_NAME="${POSTGRES_DB:-flowdesk}"
PASS="${POSTGRES_PASSWORD:-flowdesk_dev_password}"

echo "1. Docker"
command -v docker >/dev/null && ok "docker installed" || { bad "docker not installed"; exit 1; }
docker info >/dev/null 2>&1 && ok "daemon reachable" || { bad "daemon not running - start Docker Desktop / 'sudo systemctl start docker'"; exit 1; }
docker compose version >/dev/null 2>&1 && ok "docker compose available" || bad "'docker compose' plugin missing"

echo "2. Database container"
docker compose config -q 2>/dev/null && ok "docker-compose.yml is valid" || bad "docker-compose.yml invalid"
STATE=$(docker inspect -f '{{.State.Status}}/{{if .State.Health}}{{.State.Health.Status}}{{end}}' flowdesk-postgres 2>/dev/null || true)
[ "$STATE" = "running/healthy" ] && ok "flowdesk-postgres is running and healthy" || bad "container state: ${STATE:-not created} (run: npm run db:up)"

echo "3. Port and credentials"
case "$(grep -E '^DATABASE_URL=' apps/api/.env 2>/dev/null)" in
  *":$PORT/"*) ok "apps/api/.env DATABASE_URL uses port $PORT (matches compose)";;
  "") bad "apps/api/.env missing - copy apps/api/.env.example";;
  *) bad "apps/api/.env DATABASE_URL port differs from compose port $PORT";;
esac
if docker compose exec -T -e PGPASSWORD="$PASS" postgres psql -h 127.0.0.1 -U "$USER_NAME" -d "$DB_NAME" -tAc 'select 1' >/dev/null 2>&1; then
  ok "login works with the configured password"
else
  bad "password rejected -> run: bash scripts/fix-db-password.sh   (non-destructive; never use 'down -v')"
fi
echo; [ $FAILED = 0 ] && echo "All checks passed." || echo "Some checks failed - see above."
exit $FAILED
