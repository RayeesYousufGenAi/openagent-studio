ALTER TABLE workspace_jobs ADD COLUMN claim_token uuid;
UPDATE workspace_jobs SET status='uncertain' WHERE status='running';
UPDATE workspace_runs SET status='uncertain' WHERE status='running' AND job_id IS NOT NULL;
