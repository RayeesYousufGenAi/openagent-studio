CREATE TABLE sandbox_subscription_sequences (workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE RESTRICT, sequence bigint NOT NULL CHECK(sequence>0));
