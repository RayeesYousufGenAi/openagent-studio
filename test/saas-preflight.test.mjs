import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { preflight } from "../ops/preflight.mjs";

const VALID_ENV = {
  PORT: "3001",
  OPENAGENT_SAAS_HOST: "0.0.0.0",
  OPENAGENT_SAAS_STORAGE_KEY: "0123456789abcdef".repeat(4),
  OPENAGENT_DATABASE_URL: "postgres://studio_user:secret_pass_value@db.example.com:5432/openagent_prod",
  OPENAGENT_DATABASE_TLS: "verify-full",
  OPENAGENT_RESEND_API_KEY: "re_test_mock_key_value",
  OPENAGENT_EMAIL_FROM: "noreply@openagent.example.com",
  OPENAGENT_PUBLIC_ORIGIN: "https://studio.example.com"
};

test("preflight accepts valid production-candidate configuration offline", () => {
  const result = preflight(VALID_ENV);
  assert.equal(result.configurationValid, true);
  assert.deepEqual(result.failures, []);
  assert.equal(result.releaseApproved, false);
  assert.equal(result.liveConnectivityVerified, false);
});

test("preflight rejects missing, placeholder, or unsafe configuration without leaking secrets", () => {
  const cases = [
    [{ ...VALID_ENV, OPENAGENT_SAAS_STORAGE_KEY: "0".repeat(64) }, /OPENAGENT_SAAS_STORAGE_KEY/],
    [{ ...VALID_ENV, OPENAGENT_SAAS_STORAGE_KEY: "short" }, /OPENAGENT_SAAS_STORAGE_KEY/],
    [{ ...VALID_ENV, OPENAGENT_DATABASE_TLS: "local-preview" }, /OPENAGENT_DATABASE_TLS/],
    [{ ...VALID_ENV, OPENAGENT_DATABASE_URL: "postgres://studio_user:secret_pass_value@db.example.com/openagent_prod?sslmode=disable" }, /override TLS/],
    [{ ...VALID_ENV, OPENAGENT_DATABASE_URL: "postgres://db.example.com/openagent_prod" }, /credentials/],
    [{ ...VALID_ENV, OPENAGENT_RESEND_API_KEY: undefined }, /OPENAGENT_RESEND_API_KEY/],
    [{ ...VALID_ENV, OPENAGENT_EMAIL_FROM: "not-an-email" }, /OPENAGENT_EMAIL_FROM/],
    [{ ...VALID_ENV, OPENAGENT_PUBLIC_ORIGIN: "http://studio.example.com" }, /OPENAGENT_PUBLIC_ORIGIN/],
    [{ ...VALID_ENV, OPENAGENT_PUBLIC_ORIGIN: "https://127.0.0.1:3001" }, /loopback/],
    [{ ...VALID_ENV, PORT: "99999" }, /PORT/],
    [{ ...VALID_ENV, OPENAGENT_SAAS_HOST: "example.com" }, /OPENAGENT_SAAS_HOST/]
  ];

  for (const [env, pattern] of cases) {
    const result = preflight(env);
    assert.equal(result.configurationValid, false);
    const joined = result.failures.join(" | ");
    assert.match(joined, pattern);
    assert.doesNotMatch(joined, /secret_pass_value/);
    assert.doesNotMatch(joined, /re_test_mock_key_value/);
    assert.doesNotMatch(joined, /0123456789abcdef/);
  }
});

test("preflight CLI exits non-zero on invalid env and prints no secrets", () => {
  const res = spawnSync(process.execPath, ["ops/preflight.mjs"], {
    env: {
      PATH: process.env.PATH,
      OPENAGENT_SAAS_STORAGE_KEY: "0".repeat(64),
      OPENAGENT_DATABASE_URL: "postgres://u:super_secret_pw@db.example.com/app",
      OPENAGENT_RESEND_API_KEY: "re_super_secret_api_key"
    },
    encoding: "utf8",
    timeout: 5000
  });
  assert.equal(res.status, 1);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.configurationValid, false);
  assert.equal(parsed.releaseApproved, false);
  assert.doesNotMatch(res.stdout + res.stderr, /super_secret_pw|re_super_secret_api_key/);
});
