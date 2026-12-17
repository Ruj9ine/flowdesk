# FlowDesk

A multi-tenant project and team management SaaS: workspaces with role-based access, projects, tasks, a drag-and-drop Kanban board, comments, activity tracking and analytics built from real database records.

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS 4 · React Router · TanStack Query · dnd-kit — Node 22 · Express 5 · Prisma 6 · PostgreSQL 16 · Zod · JWT (HttpOnly cookies) — Vitest · Supertest · Playwright · Docker Compose · GitHub Actions.

## Features

| Area | What works |
|---|---|
| Auth | Register, login, logout, current user, bcrypt hashing, 15-min access JWT + rotating 7-day refresh sessions stored server-side (hashed), refresh-token reuse detection, password change (revokes other sessions), auth rate limiting, CSRF/origin protection |
| Workspaces | Create, list, switch, edit, delete (owner, name confirmation), members, email-bound invitations (shareable link), role changes, member removal / leave, last-owner protection |
| Roles | `OWNER` / `ADMIN` / `MEMBER` enforced on the **backend** (`apps/api/src/lib/permissions.ts`); the UI only mirrors them for UX |
| Projects | CRUD, status (active / on hold / completed / archived), deadline, progress from task counts, search, filter, sort, pagination |
| Tasks | CRUD, assignment (members only), priority, due date, status, search, filters (status, priority, assignee, project, overdue), sorting, pagination |
| Kanban | dnd-kit board; moves persist via fractional positions (with automatic rebalancing); keyboard and "Move to" menu alternatives |
| Comments & activity | Comments with authorship rules; activity records for workspace, project, task, assignment, status, comment and membership events |
| Dashboard & analytics | Project/task counts, my open tasks, overdue, upcoming deadlines, project progress, status/priority distribution, completion rate, weekly throughput, per-member workload — all computed from the database |

> **No email delivery.** Invitations return a one-time link that an admin shares manually; FlowDesk does not send email.

## Repository layout

```
apps/api   Express modular monolith: modules/<feature>/{routes,controller,service,schemas}, middleware, lib, prisma/
apps/web   React SPA: pages/, components/, features/ (auth, workspace), lib/ (api client, queries, formatters)
e2e        Playwright end-to-end journey
docs       Deployment guide
scripts    Non-destructive database helpers
```

## Local development

Requirements: Node ≥ 20.19 (22 recommended), Docker.

```bash
cp .env.example .env                       # docker-compose variables
cp apps/api/.env.example apps/api/.env     # then set JWT_SECRET (see the comment inside)
npm install
npm run db:up                              # PostgreSQL 16 on 127.0.0.1:5432
npm run db:migrate                         # prisma migrate deploy
npm run db:seed                            # optional: demo@flowdesk.dev / Demo1234
npm run dev                                # API :5000, web :5173 (Vite proxies /api)
```

Open http://localhost:5173.

### If PostgreSQL says "password authentication failed for user flowdesk"

`POSTGRES_PASSWORD` only applies the **first** time the Docker volume is created. If the volume was initialised with an older password, changing the config later has no effect. Also confirm `DATABASE_URL` uses port **5432** (the port the compose file publishes).

```bash
./scripts/fix-db-password.sh
```

This resets the role's password to the one in your configuration over the container's local socket. It does not delete any data. **Never** use `docker compose down -v` for this: it deletes the volume.

## Testing

```bash
npm run test:api     # 75 tests: unit + integration (needs Postgres; uses the flowdesk_test database)
npm run test:web     # 30 tests: components, forms, auth state, protected routes, dashboard, Kanban
npm run test:e2e     # Playwright journey (needs Postgres + `npx playwright install chromium`)
npm run typecheck && npm run lint && npm run build
```

Create the two throwaway databases once: `docker compose exec postgres psql -U flowdesk -d postgres -c "create database flowdesk_test" -c "create database flowdesk_e2e"`. Their reset scripts refuse to run against any database not named `*_test` / `*_e2e`. Compiled `dist/` output is excluded from test discovery.

The E2E journey covers: register → log out/in → create workspace → project → tasks → assign → drag a card across Kanban columns (verified after reload) → comment → dashboard statistics → log out.

## Architecture notes

- **Modular monolith.** Each feature module owns its routes, controller, service and Zod schemas. Errors are thrown as `AppError` and rendered by one handler: `{ success:false, code, message, details? }`. Successful responses are `{ success:true, data, meta? }`.
- **Tenant isolation.** Every `/workspaces/:id/*` route passes `requireMembership`; non-members get **404** (not 403) so workspace ids aren't discoverable. Every query is additionally scoped by `workspaceId`, so a valid id from another workspace cannot be read or modified.
- **Sessions.** Access JWT (15 min, `Path=/api/v1`) + opaque refresh token (7 days, `Path=/api/v1/auth`), both `HttpOnly`, `SameSite=Lax`, `Secure` in production. Only a SHA-256 of the refresh token is stored. Rotating a token revokes the old one; replaying a revoked token revokes all of that user's sessions.
- **CSRF.** State-changing requests need `X-Requested-With: flowdesk` and, if an `Origin` header is present, it must be in `CLIENT_URL`.
- **Same-origin API.** The browser always calls `/api/v1` on its own origin (Vite proxy locally, Vercel rewrite in production), keeping cookies first-party.
- **Prisma** uses `engineType = "client"` with the `pg` driver adapter (no native query-engine binary to ship).

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (Vercel + Render + Neon).

## Known limitations

- No email sending (invitation links are shared manually); no password reset flow.
- The board loads up to 200 tasks per project; larger projects fall back to the paginated list.
- Real-time collaboration is not implemented; other users' changes appear on refetch.
