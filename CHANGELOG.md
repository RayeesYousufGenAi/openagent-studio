# Changelog

All notable changes to **OpenAgent Studio** (created by Rayees Yousuf) are documented in this file.

## [1.0.0-beta.1] — Unreleased (Beta Candidate)

### Added
- Offline production configuration preflight (`ops/preflight.mjs`, `npm run preflight`) and unit tests (`test/saas-preflight.test.mjs`).
- Environment configuration template (`.env.example`) covering Legacy, AI providers, SaaS, and monitoring.
- Reproducible dependency lockfile (`package-lock.json`) and `npm ci` in `Dockerfile.saas`.
- Portable SaaS deployment template (`compose.saas.yaml`), Nginx reverse proxy example (`ops/nginx.conf.example`), and deployment/recovery guide (`docs/DEPLOYMENT.md`).
- Security headers (`X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag`) and opt-in `OPENAGENT_TRUST_PROXY=1` rate-limit IP handling in `src/saas/server.mjs`.
- Startup storage key format and `NODE_ENV=production` guard in `src/saas/worker.mjs`.
- Project governance and documentation (`SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`).

### Fixed
- Aligned `ops/preflight.mjs` database TLS validation with `src/saas/db.mjs` (`OPENAGENT_DATABASE_TLS=verify-full` without `sslmode=` URL overrides).
- Fixed static route matching in `src/saas/server.mjs` so URLs with query parameters (e.g. `/beta?ref=...`) resolve cleanly.
