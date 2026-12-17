# Deploying FlowDesk (Vercel + Render + Neon)

Limits below were checked against the providers' own documentation on 2026-11-05 and change over time — re-check before relying on them.

| Piece | Service | Free-tier facts that matter |
|---|---|---|
| Database | **Neon** | 1 GB storage/project, 100 CU-hours/project/month; compute **suspends after 5 min idle** (first query after idle is slower). |
| API | **Render** web service (free) | **Spins down after 15 min without traffic; ~1 min cold start**; 750 free instance hours/month per workspace. |
| Web | **Vercel** Hobby | Personal, **non-commercial use only**; generous bandwidth/request quotas. |

Do **not** use Render's free PostgreSQL for anything you want to keep: free databases **expire after 30 days** (then are deleted after a 14-day grace period) and have no backups.

Cold starts are the main user-visible cost: the first request after 15 idle minutes takes about a minute. Mitigate with a paid Render instance, or accept it for a portfolio demo.

## 1. Database (Neon)

1. Create a project and database. Copy two connection strings from the dashboard: the **direct** one and the **pooled** one (host contains `-pooler`).
2. Remove `channel_binding=require` if present and keep `sslmode=require`.
3. Run migrations from your machine against the **direct** string:
   ```bash
   DATABASE_URL='<direct string>' npm run db:migrate
   ```
   (The Render start command also runs `prisma migrate deploy`, which is a no-op when already applied.)

## 2. API (Render)

1. New → Blueprint → select this repo (`render.yaml`), or create a Node web service manually with the same commands.
2. Set the secrets (never commit them):
   - `DATABASE_URL` = Neon **pooled** string
   - `JWT_SECRET` = `openssl rand -base64 48`
   - `CLIENT_URL` = your exact Vercel origin, e.g. `https://flowdesk-yourname.vercel.app` (https, no trailing slash; add custom domains comma-separated)
3. `TRUST_PROXY=2` assumes browser → Vercel → Render. If the rate limiter appears to treat all users as one IP, adjust this value (check `req.ip` in logs).
4. The API refuses to start in production with a placeholder `JWT_SECRET` or a non-https `CLIENT_URL`.

## 3. Web (Vercel)

1. Import the repo; set **Root Directory** to `apps/web`.
2. Edit `apps/web/vercel.json` and replace `REPLACE-WITH-YOUR-RENDER-SERVICE` with your Render hostname. The rewrite makes `/api/*` same-origin, so cookies are first-party and `SameSite=Lax` works.
3. Deploy. No environment variables are required.

## 4. Smoke tests

```bash
API=https://<service>.onrender.com
WEB=https://<app>.vercel.app
curl -s $API/api/v1/health                       # {"success":true,...,"database":"up"}   (may take ~1 min if asleep)
curl -s $WEB/api/v1/health                       # same response through the Vercel rewrite
curl -si -X POST $WEB/api/v1/auth/login -H 'Content-Type: application/json' -d '{}' | head -1   # 403: CSRF header required
```

Then in the browser: register → create workspace → create project and a task → drag it on the board → reload (the move persists) → log out.

## Notes

- Rotate `JWT_SECRET` if it was ever committed or shared; doing so signs everyone out.
- Backups: Neon free has limited point-in-time restore; export with `pg_dump` for anything important.
- Not verified by the author at the time of writing: the Vercel/Render/Neon steps above could not be run from the development sandbox (no account access), so treat the first deploy as the verification and report any discrepancy.
