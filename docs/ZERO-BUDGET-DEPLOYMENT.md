# OpenAgent Studio — Zero-Budget Deployment Guide (₹0/month)

**Creator:** Rayees Yousuf  
**Target Version:** `1.0.0-beta.1`  
**Recurring Infrastructure Budget:** ₹0/month (Always Free / Free Tier only)

---

## 1. Primary Architecture: Oracle Cloud Always Free (ARM64)

Subject to regional Always Free capacity and account eligibility:

- **Compute:** Ampere A1 ARM64 VM (Ubuntu 24.04 LTS), Docker + Docker Compose.
- **Services (`compose.saas.yaml`):**
  - `web`: `node src/saas/start.mjs` (port `3001`, bound to `127.0.0.1`).
  - `worker`: `node src/saas/worker.mjs` (continuous background queue/scheduler).
  - `postgres`: PostgreSQL 16 container (bound to internal Docker network only; never expose port `5432` publicly).
- **Reverse Proxy & HTTPS:** Nginx (`ops/nginx.conf.example`) terminating TLS via Let's Encrypt (`certbot`) on a free HTTPS subdomain (e.g., DuckDNS or Cloudflare-proxied subdomain). Set `OPENAGENT_TRUST_PROXY=1`.
- **Firewall:** Allow only ports `80/tcp`, `443/tcp`, and restricted SSH (`22/tcp` by key only).

## 2. Restricted Fallback (If Oracle Capacity Is Unavailable)

- **Render Free Web Service + Neon Free PostgreSQL:** Suitable for restricted demonstrations only. Free web services sleep on inactivity and free dedicated background workers are unavailable, so continuous scheduled automation (`worker.mjs`) is **not** guaranteed on Render's free tier.

## 3. Transactional Email (Resend Free Tier)

- Set `OPENAGENT_RESEND_API_KEY` and `OPENAGENT_EMAIL_FROM` together to enforce email verification and enable password recovery.
- **Note:** Resend requires DNS verification of a sender domain; a shared free subdomain may not qualify without a custom domain controlled by the owner.

## 4. Zero-Budget Beta Limits (Server-Side)

Configure in `.env` (never commit):
- `OPENAGENT_BETA_INVITE_CODE=<random-secret>` (invite-only registration)
- `OPENAGENT_BETA_MAX_USERS=25`
- `OPENAGENT_BETA_MAX_WORKSPACES_PER_USER=1`
- `OPENAGENT_BETA_MAX_WORKFLOWS=10`
- `OPENAGENT_BETA_MAX_NODES=50`
- `OPENAGENT_BETA_MAX_CONCURRENT_JOBS=2`
- Monthly execution cap: `100` runs/workspace (`src/saas/entitlements.mjs`)
- BYOK AI keys only (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, or opt-in `OPENAGENT_OLLAMA=1`).
