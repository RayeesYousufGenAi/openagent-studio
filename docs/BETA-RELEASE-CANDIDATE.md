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

## Verified engineering baseline
Commit 2ca776da81440fb79048a5c4502c9b3d2a812a47 passed CI #328, PostgreSQL #230, container security #49 (both images), dependency security #53, runtime #269 and backup restore #44. This evidence applies to that commit only.

## Email and environment preflight
- Configure OPENAGENT_DATABASE_URL using a dedicated database account and verified TLS in the authorized hosting environment.
- Generate OPENAGENT_SAAS_STORAGE_KEY using a cryptographically secure 32-byte random value encoded as hex. Store and back up separately from the database.
- Set OPENAGENT_RESEND_API_KEY and OPENAGENT_EMAIL_FROM together in the secret manager. Verify the sender domain with the provider; do not commit secrets.
- Email configuration enables mandatory account verification. Missing one of the two values fails startup. Without either value, preview mode does not enforce verification.
- Mocked email tests are not proof of real delivery. Before release, obtain approval for controlled verification and reset messages to operator-owned test accounts, check expiry and replay rejection, and confirm no secrets appear in logs.
- NODE_ENV=production remains deliberately blocked. Do not bypass this guard using preview mode for public hosting.
- Confirm HTTPS, proxy configuration, worker lifecycle, restore drill and monitoring before requesting release acceptance.

## Outstanding acceptance
Record the candidate SHA, all six workflow results, reviewed screenshots, approved legal/support details, verified email delivery and operator sign-off. No release tag or deployment is authorized by this checklist.
