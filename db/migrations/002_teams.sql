CREATE TABLE workspace_invitations (
 token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
 workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 email text NOT NULL CHECK (email=lower(email) AND length(email)<=254),
 role text NOT NULL CHECK (role IN ('admin','editor','viewer')),
 expires_at timestamptz NOT NULL,
 created_by uuid NOT NULL REFERENCES users(id)
);
CREATE TABLE workspace_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 actor_id uuid NOT NULL REFERENCES users(id),
 action text NOT NULL,
 target text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workspace_audit_idx ON workspace_audit(workspace_id,id DESC);
