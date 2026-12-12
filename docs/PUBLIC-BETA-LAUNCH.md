# OpenAgent Studio — Public Beta Launch Checklist

**Status:** Pre-launch engineering complete on `feat/public-beta-launch`. **Live deployment and public registration remain blocked pending owner provisioning and sign-off.**

## Pre-Launch Gate Checklist

- [x] Offline configuration preflight (`npm run preflight` / `ops/preflight.mjs`)
- [x] Server-side beta caps & invite-only registration (`src/saas/beta-limits.mjs`)
- [x] Verified PostgreSQL TLS (`OPENAGENT_DATABASE_TLS=verify-full`) with URL override rejection (`src/saas/db.mjs`)
- [x] Security headers, `OPENAGENT_TRUST_PROXY=1` rightmost-XFF check, and `noindex` / `Disallow: /` protection
- [x] Draft Privacy Policy (`public/privacy.html`) & Beta Terms / Acceptable Use (`public/terms.html`)
- [ ] **Owner:** Provision zero-cost VM + PostgreSQL + HTTPS subdomain
- [ ] **Owner:** Configure verified Resend sender domain (`OPENAGENT_RESEND_API_KEY`, `OPENAGENT_EMAIL_FROM`) and test live verification/reset emails
- [ ] **Owner:** Confirm legal identity, support email, data deletion procedure, and software license
- [ ] **Owner:** Run real PostgreSQL benchmarks (`OPENAGENT_DATABASE_URL=... node ops/benchmark.mjs`) on target host
- [ ] **Owner:** Approve lifting `NODE_ENV=production` block and `noindex` / `Disallow: /` only when ready for public launch
