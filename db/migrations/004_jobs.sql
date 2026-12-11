CREATE TABLE workspace_jobs (
 workspace_id uuid NOT NULL,
 id uuid NOT NULL,
 workflow_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES users(id),
 payload text NOT NULL,
 status text NOT NULL CHECK(status IN ('queued','running','completed','failed','uncertain')),
 lease_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,workflow_id) REFERENCES workspace_workflows(workspace_id,id)
);
CREATE INDEX workspace_jobs_queue ON workspace_jobs(status,created_at);
CREATE TABLE workspace_schedules (
 workspace_id uuid NOT NULL,
 id uuid NOT NULL,
 workflow_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES users(id),
 interval_ms integer NOT NULL CHECK(interval_ms BETWEEN 60000 AND 2147483647),
 next_at timestamptz NOT NULL,
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,workflow_id) REFERENCES workspace_workflows(workspace_id,id)
);
