ALTER TABLE workspace_runs DROP CONSTRAINT workspace_runs_status_check;
ALTER TABLE workspace_runs ADD CHECK(status IN ('running','completed','failed','uncertain','paused','rejected'));
ALTER TABLE workspace_jobs DROP CONSTRAINT workspace_jobs_status_check;
ALTER TABLE workspace_jobs ADD CHECK(status IN ('queued','running','completed','failed','uncertain','paused','rejected'));
ALTER TABLE workspace_runs ADD COLUMN checkpoint text;
ALTER TABLE workspace_jobs ADD COLUMN resume_run_id uuid;
CREATE TABLE workspace_webhooks (
 workspace_id uuid NOT NULL,
 id uuid NOT NULL,
 workflow_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES users(id),
 secret text NOT NULL,
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,workflow_id) REFERENCES workspace_workflows(workspace_id,id)
);
CREATE TABLE workspace_webhook_events (
 workspace_id uuid NOT NULL,
 webhook_id uuid NOT NULL,
 event_id text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,webhook_id,event_id),
 FOREIGN KEY(workspace_id,webhook_id) REFERENCES workspace_webhooks(workspace_id,id) ON DELETE CASCADE
);
