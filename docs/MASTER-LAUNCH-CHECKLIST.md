# OpenAgent Studio — Master Launch Checklist

**Product:** OpenAgent Studio (`1.0.0-beta.1`)  
**Creator:** Rayees Yousuf ([GitHub](https://github.com/RayeesYousufGenAi))  
**Branch:** `feat/launch-hardening`

## Engineering & Security
- [x] Atomic database-backed beta quotas (`accounts.mjs`, `teams.mjs`, `workspaces.mjs`, `jobs.mjs`)
- [x] 30-day terminal job/run retention cleanup (`cleanupRetention` in `jobs.mjs` & `worker.mjs`)
- [x] Beta environment variables wired into `compose.saas.yaml` and `.env.example`
- [x] Verified PostgreSQL TLS (`OPENAGENT_DATABASE_TLS=verify-full`) and URL override rejection
- [x] Security headers (`CSP`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag`)
- [x] Opt-in `OPENAGENT_TRUST_PROXY=1` rightmost-XFF rate-limit IP handling
- [x] Custom `public/404.html` and pre-release `noindex` / `Disallow: /` protections

## Owner-Dependent Infrastructure & Launch Gates
- [ ] Provision ₹0/month hosting (Oracle Cloud Always Free ARM64 VM or approved fallback)
- [ ] Configure free HTTPS subdomain + Nginx + Certbot SSL
- [ ] Run real PostgreSQL benchmarks (`OPENAGENT_DATABASE_URL=... node ops/benchmark.mjs`)
- [ ] Verify Resend sender domain & test live verification/reset emails
- [ ] Confirm legal identity, support/privacy/deletion contact, and license
- [ ] Authorize lifting `NODE_ENV=production` guard and `noindex` / `Disallow: /`
