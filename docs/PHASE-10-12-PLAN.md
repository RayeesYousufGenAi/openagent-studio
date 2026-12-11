# Phase 10–12 roadmap

Phase 9 developer-preview baseline: fd43648e1b4c06605ed5d758ed4eaf5b39430eb8. Preserve legacy entrypoint and tests.

## Phase 10: Advanced integrations and automation
Tenant-scoped read-only GitHub, Google and Shopify adapters; fixed destination allowlists, encrypted credentials, bounded response size, timeout, no redirects, mock tests. Then explicit approval for write actions, scoped OAuth, trigger configuration, retry policies, audit and dashboard controls. No live third-party calls in CI.

## Phase 11: Subscription and billing
Workspace plans, entitlement checks, atomic usage reservations, immutable billing event ledger, signed idempotent payment webhooks, checkout and customer portal. Provider, currency, prices, tax treatment and merchant account must be confirmed before live billing. Sandbox tests only until approved.

## Phase 12: Production security and launch
Verified email ownership, account recovery, shared rate limits, TLS, secret management, dependency scanning, backup/restore drills, observability, deployment manifests, staging and rollback verification. Production launch requires confirmed hosting, domain, credentials and explicit release approval. Never commit secrets. No production readiness claims without evidence.

Each phase requires passing CI, PostgreSQL and runtime validation; record limitations and actual results. No destructive migration of legacy data.
