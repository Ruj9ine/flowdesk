#!/usr/bin/env bash
# Creates one conventional commit per delivery phase. Run from anywhere inside the repo
# AFTER applying flowdesk-changes.zip. Safe to re-run: phases with nothing to stage are skipped.
set -euo pipefail
cd "$(dirname "$0")/.."
git rev-parse --git-dir >/dev/null 2>&1 || { echo "Not a git repository (run: git init)"; exit 1; }

TRAILER=""   # add your own trailer lines here if you want any

phase() {  # phase "<message>" <pathspec...>
  local msg="$1"; shift
  git add -A -- "$@" 2>/dev/null || true
  if git diff --cached --quiet; then echo "skip: $msg"; return; fi
  git commit -q -m "$msg${TRAILER:+

$TRAILER}"
  echo "done: $msg"
}

phase "chore: add repo hygiene, env examples and workspace scripts" \
  .gitignore .env.example apps/api/.env.example package.json package-lock.json apps/api/package.json apps/web/package.json
phase "fix(db): add non-destructive postgres password repair and align ports" \
  scripts/fix-db-password.sh scripts/docker-doctor.sh docker-compose.yml
phase "feat(api): add session and invitation models with migration" \
  apps/api/prisma
phase "feat(api): harden config, auth sessions, csrf, errors and health" \
  apps/api/src/config apps/api/src/app.ts apps/api/src/server.ts apps/api/src/middleware apps/api/src/modules/auth apps/api/src/lib/schemas.ts
phase "feat(api): workspaces, members, invitations, projects, tasks, kanban, comments, analytics" \
  apps/api/src/modules apps/api/src/lib
phase "feat(web): theme, api client, auth, routing and layout" \
  apps/web/index.html apps/web/public apps/web/vite.config.ts apps/web/tsconfig.app.json apps/web/src/index.css apps/web/src/main.tsx apps/web/src/App.tsx apps/web/src/lib apps/web/src/features apps/web/src/components/Logo.tsx apps/web/src/components/AuthShell.tsx apps/web/src/components/AppLayout.tsx
phase "feat(web): add all pages and drag-and-drop kanban board" \
  apps/web/src
phase "test: add api, web and playwright suites" \
  apps/api/src apps/web/src playwright.config.ts e2e
phase "ci: add pipeline; docs: deployment guide and readme" \
  .github render.yaml apps/web/vercel.json docs README.md
phase "chore: commit any remaining changes" .
git log --oneline
