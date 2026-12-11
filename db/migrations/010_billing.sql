CREATE TABLE workspace_subscriptions (
 workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE RESTRICT,
 plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','enterprise')),
 status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('inactive','active','past_due','cancelled')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE workspace_usage_reservations (
 workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
 period_start date NOT NULL,
 metric text NOT NULL,
 quantity bigint NOT NULL CHECK (quantity >= 0),
 PRIMARY KEY(workspace_id,period_start,metric)
);
CREATE TABLE billing_events (
 provider text NOT NULL,
 event_id text NOT NULL,
 workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
 payload_hash text NOT NULL CHECK (length(payload_hash)=64),
 received_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(provider,event_id)
);
