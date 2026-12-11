# Phase 9 implementation plan
Preserve the existing local entrypoint and all Phase 1–8 tests. New SaaS mode must remain opt-in and inaccessible until authentication and isolation are wired end to end.

1. PostgreSQL foundation: versioned transactional migrations, users, hashed sessions, workspaces, membership roles, tenant-scoped workflow records. Validate on real PostgreSQL in CI.
2. Authentication: scrypt password hashing with random salt, opaque random session tokens stored as hashes, expiration/revocation, bounded requests, rate limiting, generic authentication errors.
3. Authorization: membership checked on every operation, deny by default, owner/admin/editor/viewer permission matrix, tenant-scoped SQL and negative cross-tenant tests. No client-supplied role trust.
4. Execution: migrate runs, schedules, jobs, approvals, replay cache and recovery to transactional tenant-scoped storage; prevent global environment credentials from being exposed to tenants. Preserve atomic finalization and uncertain-job handling.
5. UI: account and workspace selection, membership management and audit logs. Cookie sessions require CSRF protection and secure transport.
6. Migration: explicit offline import with owner assignment, backup and validation, no destructive automatic conversion. Regression, concurrent transaction and isolation tests required before acceptance.

No deployment, billing or Phase 10. Foundation schema is not a live SaaS service. Existing local storage remains unchanged until parity is proven.
