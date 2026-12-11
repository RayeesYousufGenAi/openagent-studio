ALTER TABLE workspace_credentials DROP CONSTRAINT workspace_credentials_provider_check;
ALTER TABLE workspace_credentials ADD CONSTRAINT workspace_credentials_provider_check CHECK (provider IN ('openai','deepseek','anthropic','gemini','github','google','shopify'));
CREATE TABLE oauth_transactions (
 state_hash text PRIMARY KEY,
 session_hash text NOT NULL,
 workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 provider text NOT NULL CHECK(provider IN ('github','google')),
 verifier_ciphertext text NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX oauth_transactions_expiry ON oauth_transactions(expires_at);
