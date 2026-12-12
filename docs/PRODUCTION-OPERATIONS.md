# OpenAgent Studio — Production Operations & Recovery

## 1. Health & Readiness Monitoring

- **Liveness:** `GET /health` -> `200 {"status":"ok"}`
- **Database Readiness:** `GET /ready` -> `200 {"status":"ready"}` or `503 {"status":"unavailable"}`
- **Monitor CLI:** `OPENAGENT_MONITOR_URL=http://127.0.0.1:3001 node ops/monitor.mjs` (probes every 30s with 5s timeout; emits `alert: true` on liveness failure or 3 consecutive readiness failures).

## 2. Container & Process Lifecycle

- Both `Dockerfile` (Legacy) and `Dockerfile.saas` (SaaS) run as non-root user `node` with `cap_drop: [ALL]`, `no-new-privileges:true`, and `read_only: true` in `compose.saas.yaml`.
- Both `ops/monitor.mjs` and `src/saas/worker.mjs` handle `SIGTERM` and `SIGINT` for graceful shutdown and clean PostgreSQL pool closure (`pool.end()`).
- Automatic restart policy: `restart: unless-stopped` in `compose.saas.yaml`.

## 3. Encrypted Backups & Off-Server Recovery

- Dump PostgreSQL with `pg_dump -Fc` and encrypt symmetrically using `gpg --symmetric --cipher-algo AES256` (validated on every push in `.github/workflows/backup-restore.yml`).
- Store encrypted dumps off-server (e.g., encrypted object storage within free tier or owner-controlled backup storage) and store `OPENAGENT_SAAS_STORAGE_KEY` separately.
- **Limitations of free infrastructure:** Single-VM free tier has no automatic multi-AZ failover; scheduled `pg_dump` backups define the recovery point (RPO <= 24h).

## 4. Rollback Procedure

1. Stop `worker` and `web` containers (`docker compose -f compose.saas.yaml stop worker web`).
2. Preserve PostgreSQL volume and `OPENAGENT_SAAS_STORAGE_KEY`.
3. Reconcile any `uncertain` jobs in `workspace_jobs` before resuming workers (never auto-retry uncertain external operations).
4. Restore previous container image tag and, if schema rollback is required, restore the encrypted `pg_dump` into a clean database and verify before starting `web` and `worker`.
