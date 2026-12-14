import { test } from "node:test";
import assert from "node:assert/strict";
import { runWorkflow, builtinHandlers } from "../src/engine.mjs";
import { saasConfig } from "../src/saas/config.mjs";
import { databaseOptions } from "../src/saas/db.mjs";
import { preflight } from "../ops/preflight.mjs";
import { parseBetaLimits, verifyInviteCode } from "../src/saas/beta-limits.mjs";
import { cleanupRetention } from "../src/saas/jobs.mjs";
import { createSaasApi } from "../src/saas/server.mjs";

test("Beta Acceptance: legacy workflow engine executes and rejects cycles", async () => {
  const res = await runWorkflow(
    {
      nodes: [
        { id: "in", type: "input" },
        { id: "c", type: "constant", config: { value: "ready" } },
        { id: "out", type: "collect", dependsOn: ["in", "c"] }
      ]
    },
    { topic: "beta" },
    builtinHandlers
  );
  assert.equal(res.status, "completed");
  assert.deepEqual(res.outputs.out, { in: { topic: "beta" }, c: "ready" });

  await assert.rejects(
    () =>
      runWorkflow(
        {
          nodes: [
            { id: "a", type: "constant", config: { value: 1 }, dependsOn: ["b"] },
            { id: "b", type: "constant", config: { value: 2 }, dependsOn: ["a"] }
          ]
        },
        {},
        builtinHandlers
      ),
    /cycle/i
  );
});

test("Beta Acceptance: production guard, verified TLS, and offline preflight", () => {
  assert.throws(
    () => saasConfig({ OPENAGENT_SAAS_STORAGE_KEY: "ab".repeat(32), NODE_ENV: "production" }),
    /Production SaaS startup blocked/
  );
  assert.deepEqual(
    databaseOptions({
      OPENAGENT_DATABASE_URL: "postgres://u:p@db.example.com:5432/app",
      OPENAGENT_DATABASE_TLS: "verify-full"
    }).ssl,
    { rejectUnauthorized: true }
  );
  const pf = preflight({
    PORT: "3001",
    OPENAGENT_SAAS_HOST: "0.0.0.0",
    OPENAGENT_SAAS_STORAGE_KEY: "0123456789abcdef".repeat(4),
    OPENAGENT_DATABASE_URL: "postgres://u:p@db.example.com:5432/app",
    OPENAGENT_DATABASE_TLS: "verify-full",
    OPENAGENT_RESEND_API_KEY: "re_mock_only",
    OPENAGENT_EMAIL_FROM: "noreply@example.com",
    OPENAGENT_PUBLIC_ORIGIN: "https://studio.example.com"
  });
  assert.equal(pf.configurationValid, true);
  assert.equal(pf.releaseApproved, false);
});

test("Beta Acceptance: beta limits, retention cleanup, security headers, 404 & SEO routes", async () => {
  const limits = parseBetaLimits({ OPENAGENT_BETA_INVITE_CODE: "code-1", OPENAGENT_BETA_MAX_USERS: "25" });
  assert.equal(verifyInviteCode(limits.inviteCode, "code-1"), true);
  assert.equal(verifyInviteCode(limits.inviteCode, "bad"), false);

  const retention = await cleanupRetention({ query: async () => ({ rowCount: 2 }) }, 30);
  assert.deepEqual(retention, { runsDeleted: 2, jobsDeleted: 2 });

  const server = createSaasApi({ query: async () => ({ rows: [] }) }, { key: "ab".repeat(32), betaLimits: limits });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const [beta, robots, sitemap, missing] = await Promise.all([
      fetch(`${base}/beta`),
      fetch(`${base}/robots.txt`),
      fetch(`${base}/sitemap.xml`),
      fetch(`${base}/unknown-page`, { headers: { Accept: "text/html" } })
    ]);
    assert.equal(beta.status, 200);
    assert.equal(beta.headers.get("x-frame-options"), "DENY");
    assert.match(beta.headers.get("x-robots-tag") ?? "", /noindex/);
    assert.equal(robots.status, 200);
    assert.match(await robots.text(), /Disallow: \//);
    assert.equal(sitemap.status, 200);
    assert.equal(missing.status, 404);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
