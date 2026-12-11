# Production release gates

Status: NOT APPROVED. No deployment or live billing authorized.

- [ ] Phase 10 write approval and duplicate protection acceptance.
- [ ] Phase 11 entitlement, usage and sandbox billing tests.
- [ ] Verified email ownership and single-use recovery tokens.
- [ ] Shared rate limiting across replicas.
- [ ] TLS and trusted proxy configuration.
- [ ] Secret manager and rotation procedure.
- [ ] Dependency and container vulnerability scanning.
- [ ] Encrypted PostgreSQL backup and isolated restore drill.
- [ ] Health/readiness, redacted logs and alerting.
- [ ] Staging smoke, browser and rollback tests.
- [ ] Hosting, domain, merchant configuration and explicit release approval.

Rollback: stop workers, preserve database and encrypted credentials, restore the previous compatible application image. Never reverse an applied migration without a tested recovery plan. Reconcile uncertain external operations before resuming workers. Preserve legacy mode and its data independently.

Record actual CI run IDs, test results and restore evidence before accepting each gate.
