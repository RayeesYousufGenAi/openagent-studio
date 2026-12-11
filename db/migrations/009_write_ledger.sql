CREATE TABLE workspace_write_operations (
 workspace_id uuid NOT NULL,
 job_id uuid NOT NULL,
 node_id text NOT NULL,
 payload_hash text NOT NULL CHECK (length(payload_hash)=64),
 status text NOT NULL CHECK (status IN ('reserved','completed','uncertain')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (workspace_id,job_id,node_id),
 FOREIGN KEY (workspace_id,job_id) REFERENCES workspace_jobs(workspace_id,id) ON DELETE RESTRICT
);
