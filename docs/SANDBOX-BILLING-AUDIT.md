# Historical sandbox billing audit

Do not deploy or enable live billing. Migration 013 isolates future sandbox subscriptions. Earlier versions could write production subscriptions; the ledger stores hashes, not full event bodies, so provenance cannot be reconstructed conclusively from a matching workspace alone.

Run this read-only query against each authorized environment before release:

```sql
SELECT s.workspace_id,s.plan,s.status,s.updated_at,
       count(e.event_id) AS sandbox_events,
       min(e.received_at) AS first_event,max(e.received_at) AS last_event
FROM workspace_subscriptions s
JOIN billing_events e ON e.workspace_id=s.workspace_id AND e.provider='sandbox'
GROUP BY s.workspace_id,s.plan,s.status,s.updated_at;
```

Treat matches as candidates, not proof. Reconcile against trusted billing records and backups with an authorized operator. Do not automatically delete or downgrade subscriptions. Record environment, timestamp, reviewed rows and approved remediation. No production database was accessed for this audit; historical contamination remains unverified.
