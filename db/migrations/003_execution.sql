CREATE TABLE workspace_credentials (
 workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 provider text NOT NULL CHECK (provider IN ('openai','deepseek','anthropic','gemini')),
 ciphertext text NOT NULL,
 PRIMARY KEY(workspace_id,provider)
);
CREATE TABLE workspace_runs (
 workspace_id uuid NOT NULL,
 id uuid NOT NULL,
 workflow_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES users(id),
 status text NOT NULL CHECK(status IN ('running','completed','failed','uncertain')),
 usage jsonb NOT NULL DEFAULT '[]',
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,workflow_id) REFERENCES workspace_workflows(workspace_id,id)
);
CREATE INDEX workspace_runs_recent ON workspace_runs(workspace_id,created_at DESC);
