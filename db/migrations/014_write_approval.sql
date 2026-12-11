ALTER TABLE workspace_runs ADD COLUMN write_intent jsonb;
ALTER TABLE workspace_runs ADD COLUMN write_approved_by uuid REFERENCES users(id);
ALTER TABLE workspace_runs ADD COLUMN write_approved_at timestamptz;
ALTER TABLE workspace_runs ADD CONSTRAINT write_approval_pair CHECK ((write_approved_by IS NULL) = (write_approved_at IS NULL) AND (write_approved_by IS NULL OR write_intent IS NOT NULL));
