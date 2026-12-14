# OpenAgent Studio — Security Audit Summary

- **Authentication & Sessions (`src/saas/auth.mjs`, `accounts.mjs`):** Salted `scrypt` (`N=32768, r=8, p=1`), timing-safe comparison, SHA-256 hashed 32-byte random session tokens, constant-time login dummy hash, generic `400`/`202` responses preventing account enumeration, and full session revocation on password reset (`account-challenges.mjs`).
- **Atomic Quota & Tenant Isolation:** Workspace membership RBAC (`owner`, `admin`, `editor`, `viewer`) enforced at every API and worker boundary; atomic transactional locks (`pg_advisory_xact_lock`, `FOR UPDATE`) prevent registration, workspace, workflow, and concurrent-job quota races.
- **BYOK & External Writes:** Credentials encrypted at rest via `OPENAGENT_SAAS_STORAGE_KEY`; read-only integrations (`integrations.mjs`) confined to fixed HTTPS endpoints with `redirect: "error"`; external writes disabled behind `approved-write.mjs` and `write-ledger.mjs`.
- **Database TLS & Proxy Security:** `OPENAGENT_DATABASE_TLS=verify-full` enforces certificate + hostname verification and rejects URL `ssl*` overrides; `OPENAGENT_TRUST_PROXY=1` uses rightmost `X-Forwarded-For` IP.
- **Startup Guard:** `NODE_ENV=production` remains blocked in both `src/saas/config.mjs` and `src/saas/worker.mjs` pending owner acceptance.
