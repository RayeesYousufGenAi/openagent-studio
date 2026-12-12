# OpenAgent Studio — Deployment, Monitoring & Recovery Guide

> Status: Beta candidate (`1.0.0-beta.1`). Production startup (`NODE_ENV=production`) remains intentionally blocked until all release gates in `docs/BETA-RELEASE-CANDIDATE.md` are approved by Rayees Yousuf.

## 1. Pre-Deployment Configuration Validation

Run the offline configuration preflight before deploying to any staging or authorized environment:

```sh
npm run preflight
```

`ops/preflight.mjs` validates `OPENAGENT_SAAS_STORAGE_KEY`, `OPENAGENT_DATABASE_URL`, `OPENAGENT_DATABASE_TLS=verify-full`, `OPENAGENT_RESEND_API_KEY`, `OPENAGENT_EMAIL_FROM`, `OPENAGENT_PUBLIC_ORIGIN`, `PORT`, and `OPENAGENT_SAAS_HOST` without making network requests or printing secrets.

## 2. Portable Deployment Targets

### Docker Compose (Self-Hosted VPS / Staging)
Use `compose.saas.yaml` for separate `web`, `worker`, and `postgres` services with `read_only: true`, dropped Linux capabilities, memory limits, and `/ready` healthchecks. Front `127.0.0.1:3001` with a TLS reverse proxy (see `ops/nginx.conf.example`) and set `OPENAGENT_TRUST_PROXY=1`.

### Managed PaaS (Railway / Render) + Managed PostgreSQL (Neon / RDS)
- **Web service:** `node src/saas/start.mjs` (set `OPENAGENT_SAAS_HOST=0.0.0.0`, `PORT=3001`, `OPENAGENT_TRUST_PROXY=1`).
- **Worker service:** `node src/saas/worker.mjs` (separate background process; never scale multiple workers without verifying `FOR UPDATE SKIP LOCKED` and lease settings).
- **Database:** Set `OPENAGENT_DATABASE_TLS=verify-full` and omit `sslmode=` query parameters from `OPENAGENT_DATABASE_URL` (see `src/saas/db.mjs`). Supply `OPENAGENT_DATABASE_CA_PEM` if using a private CA.
- **Edge / DNS (Cloudflare):** Enforce Full (Strict) SSL/TLS, WAF rate limiting on `/v1/auth/*` and `/v1/webhooks/*`, and do not cache API or `/oauth/*` routes.

## 3. Secret Management & Key Rotation

- Store `OPENAGENT_SAAS_STORAGE_KEY`, `OPENAGENT_DATABASE_URL`, and `OPENAGENT_RESEND_API_KEY` in your platform secret manager — never in `.env` files committed to Git.
- Back up `OPENAGENT_SAAS_STORAGE_KEY` separately from database backups; database backups cannot be decrypted without it.
- Use `src/saas/rotate-key.mjs` when rotating storage encryption keys.

## 4. Monitoring & Alerting

Use `ops/monitor.mjs` to probe `/health` (liveness) and `/ready` (database readiness):

```sh
OPENAGENT_MONITOR_URL=http://127.0.0.1:3001 node ops/monitor.mjs --once
```

- Probe interval: 30 seconds, timeout: 5 seconds.
- Alert on `alert: true` (liveness failure or 3 consecutive readiness failures).
- Never log request bodies, `Authorization` headers, session tokens, or query strings containing OAuth/challenge tokens.

## 5. Backup & Disaster Recovery

- **Automated validation:** `.github/workflows/backup-restore.yml` tests encrypted PostgreSQL backup and isolated restore on CI fixtures.
- **Procedure:**
  1. Stop `worker` and `web` services to prevent partial writes.
  2. Dump PostgreSQL (`pg_dump --format=custom`) and encrypt the dump at rest before uploading to off-site storage.
  3. Test restoration into a disposable database (`pg_restore`) and verify `SELECT count(*) FROM schema_migrations;` and sample workspace queries.
  4. Never overwrite production data during a restore drill.
- **Target objectives (to be confirmed by operator):** RPO <= 24h (daily encrypted backups), RTO <= 1h.
