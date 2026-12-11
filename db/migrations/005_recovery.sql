ALTER TABLE workspace_runs ADD COLUMN job_id uuid;
ALTER TABLE workspace_runs ADD COLUMN lease_until timestamptz;
ALTER TABLE workspace_runs ADD FOREIGN KEY(workspace_id,job_id) REFERENCES workspace_jobs(workspace_id,id);
UPDATE workspace_runs SET status='uncertain' WHERE status='running';
CREATE UNIQUE INDEX workspace_runs_active_job ON workspace_runs(workspace_id,job_id) WHERE status='running' AND job_id IS NOT NULL;
