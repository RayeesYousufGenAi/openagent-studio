# OpenAgent Studio — proposed v1.0.0-beta.1

Creator: Rayees Yousuf.

Status: NOT APPROVED FOR RELEASE. This document does not create a tag or publish a release.

## Scope
Free beta, existing legacy mode preserved, read-only integrations, simulated writes disabled by default, no live billing.

## Mandatory gates
- All six workflows pass on the same candidate commit; no scanner exclusions.
- PostgreSQL approval concurrency, tenant isolation, recovery and migration tests pass.
- Desktop and mobile browser screenshots inspected; onboarding tested.
- Production database, TLS, secret management, verified email delivery, backup retention and monitoring configured and tested in an authorized environment.
- Operator identity, privacy retention, legal terms and support contact approved.
- Explicit owner approval before deployment, indexing, publication or live billing.

## Rollback
Keep previous image and encrypted database backup; verify migration compatibility and restore in isolation before release. Never overwrite production data as part of a test.
