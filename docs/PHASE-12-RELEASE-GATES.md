# Production release gates

Status: NOT APPROVED. No deployment or live billing authorized.

- [ ] Phase 10 write approval and duplicate protection acceptance.
- [ ] Phase 11 entitlement, usage and sandbox billing tests.
- [ ] Verified email ownership and single-use recovery tokens.
- [ ] Shared rate limiting across replicas.
- [ ] TLS and trusted proxy configuration.
- [ ] Secret manager and rotation procedure.
- [ ] Dependency and container vulnerability scanning.
- [x] Encrypted PostgreSQL backup and isolated restore drill (CI fixture only).
- [ ] Health/readiness, redacted logs and alerting.
- [ ] Staging smoke, browser and rollback tests.
- [ ] Hosting, domain, merchant configuration and explicit release approval.

Rollback: stop workers, preserve database and encrypted credentials, restore the previous compatible application image. Never reverse an applied migration without a tested recovery plan. Reconcile uncertain external operations before resuming workers. Preserve legacy mode and its data independently.

Record actual CI run IDs, test results and restore evidence before accepting each gate.

## Evidence for ddb496a267e45a4ca718ed20931de7706f41b19a
- CI 48812920572: passed.
- PostgreSQL 48812920512: passed; browser suite 11 passed.
- Runtime 48812920754: passed.
- Dependency audit 48812920861: passed.
- Backup restore 48812920923: passed.
- Container scan 48812920546: failed on high/critical vulnerabilities; remediation requires rescan.

Monitoring configuration: probe /health for liveness and /ready for database readiness every 30 seconds with a 5-second timeout. Alert after three consecutive readiness failures. Route structured request telemetry to an access-controlled sink; never record request URLs, authorization headers or bodies. Alert on sustained 5xx rates. These are operator configuration requirements, not evidence of a deployed monitor.
