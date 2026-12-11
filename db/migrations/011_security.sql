ALTER TABLE users ADD COLUMN email_verified_at timestamptz;
CREATE TABLE account_challenges (
 token_hash text PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose text NOT NULL CHECK(purpose IN ('verify','reset')),
 expires_at timestamptz NOT NULL,
 UNIQUE(user_id,purpose)
);
CREATE TABLE shared_rate_limits (
 bucket text PRIMARY KEY,
 hits integer NOT NULL CHECK(hits>0),
 expires_at timestamptz NOT NULL
);
CREATE INDEX shared_rate_limits_expiry ON shared_rate_limits(expires_at);
