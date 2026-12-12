import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaasApi } from "../src/saas/server.mjs";
import { parseBetaLimits, publicBetaSummary, verifyInviteCode } from "../src/saas/beta-limits.mjs";

test("parseBetaLimits parses valid limits and rejects invalid ones", () => {
  const limits = parseBetaLimits({
    OPENAGENT_BETA_INVITE_CODE: "beta-secret-invite",
    OPENAGENT_BETA_MAX_USERS: "25",
    OPENAGENT_BETA_MAX_WORKSPACES_PER_USER: "1",
    OPENAGENT_BETA_MAX_WORKFLOWS: "10",
    OPENAGENT_BETA_MAX_NODES: "50",
    OPENAGENT_BETA_MAX_CONCURRENT_JOBS: "2"
  });
  assert.equal(limits.maxUsers, 25);
  assert.equal(limits.maxWorkspacesPerUser, 1);
  assert.equal(limits.maxWorkflowsPerWorkspace, 10);
  assert.equal(limits.maxNodesPerWorkflow, 50);
  assert.equal(limits.maxConcurrentJobsPerWorkspace, 2);
  assert.equal(verifyInviteCode(limits.inviteCode, "beta-secret-invite"), true);
  assert.equal(verifyInviteCode(limits.inviteCode, "wrong"), false);

  const summary = publicBetaSummary(limits);
  assert.equal(summary.inviteRequired, true);
  assert.equal("inviteCode" in summary, false);
  assert.throws(() => parseBetaLimits({ OPENAGENT_BETA_MAX_USERS: "0" }), /Invalid beta limit/);
});

test("server enforces invite-only registration and beta limits without leaking inviteCode", async () => {
  const sessionRow = { user_id: "00000000-0000-0000-0000-000000000001" };
  const pool = {
    query: async (sql) => {
      if (sql.includes("shared_rate_limits")) return { rows: [{ hits: 1 }] };
      if (sql.includes("FROM sessions")) return { rows: [sessionRow] };
      if (sql.includes("FROM users")) return { rows: [{ count: 25 }] };
      if (sql.includes("FROM memberships")) return { rows: [{ count: 1 }] };
      if (sql.includes("FROM workspace_workflows")) return { rows: [{ count: 10 }] };
      if (sql.includes("FROM workspace_jobs")) return { rows: [{ count: 2 }] };
      return { rows: [] };
    }
  };
  const betaLimits = parseBetaLimits({
    OPENAGENT_BETA_INVITE_CODE: "only-invited-users",
    OPENAGENT_BETA_MAX_USERS: "25",
    OPENAGENT_BETA_MAX_WORKSPACES_PER_USER: "1",
    OPENAGENT_BETA_MAX_WORKFLOWS: "10",
    OPENAGENT_BETA_MAX_NODES: "2",
    OPENAGENT_BETA_MAX_CONCURRENT_JOBS: "2"
  });

  const server = createSaasApi(pool, { key: "ab".repeat(32), betaLimits });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const summaryRes = await fetch(`${base}/v1/beta-limits`);
    assert.equal(summaryRes.status, 200);
    const summary = await summaryRes.json();
    assert.equal(summary.inviteRequired, true);
    assert.equal(summary.maxUsers, 25);

    const noInvite = await fetch(`${base}/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@example.com", password: "long-password-123" })
    });
    assert.equal(noInvite.status, 403);

    const atUserCap = await fetch(`${base}/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@example.com", password: "long-password-123", inviteCode: "only-invited-users" })
    });
    assert.equal(atUserCap.status, 403);

    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${"a".repeat(64)}`
    };
    const wsCap = await fetch(`${base}/v1/workspaces`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ name: "Extra" })
    });
    assert.equal(wsCap.status, 403);

    const wid = "00000000-0000-0000-0000-000000000002";
    const nodeCap = await fetch(`${base}/v1/workspaces/${wid}/workflows`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ name: "Big", definition: { nodes: [{ id: "1" }, { id: "2" }, { id: "3" }] } })
    });
    assert.equal(nodeCap.status, 400);

    const wfCap = await fetch(`${base}/v1/workspaces/${wid}/workflows`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ name: "Ok", definition: { nodes: [{ id: "1" }] } })
    });
    assert.equal(wfCap.status, 403);

    const jobCap = await fetch(`${base}/v1/workspaces/${wid}/jobs`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ workflowId: wid, input: {} })
    });
    assert.equal(jobCap.status, 429);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
