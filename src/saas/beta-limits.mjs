import { createHash, timingSafeEqual } from "node:crypto";

function positiveInt(raw) {
  if (raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 1000000) {
    throw Error("Invalid beta limit configuration");
  }
  return n;
}

export function parseBetaLimits(env = process.env) {
  const inviteCode = typeof env.OPENAGENT_BETA_INVITE_CODE === "string" && env.OPENAGENT_BETA_INVITE_CODE.length > 0
    ? env.OPENAGENT_BETA_INVITE_CODE
    : null;
  return Object.freeze({
    inviteCode,
    maxUsers: positiveInt(env.OPENAGENT_BETA_MAX_USERS),
    maxWorkspacesPerUser: positiveInt(env.OPENAGENT_BETA_MAX_WORKSPACES_PER_USER),
    maxWorkflowsPerWorkspace: positiveInt(env.OPENAGENT_BETA_MAX_WORKFLOWS),
    maxNodesPerWorkflow: positiveInt(env.OPENAGENT_BETA_MAX_NODES),
    maxConcurrentJobsPerWorkspace: positiveInt(env.OPENAGENT_BETA_MAX_CONCURRENT_JOBS)
  });
}

export function verifyInviteCode(expected, provided) {
  if (!expected) return true;
  if (typeof provided !== "string" || !provided) return false;
  const a = createHash("sha256").update(expected).digest();
  const b = createHash("sha256").update(provided).digest();
  return timingSafeEqual(a, b);
}

export function publicBetaSummary(betaLimits) {
  return {
    inviteRequired: Boolean(betaLimits?.inviteCode),
    maxUsers: betaLimits?.maxUsers ?? null,
    maxWorkspacesPerUser: betaLimits?.maxWorkspacesPerUser ?? null,
    maxWorkflowsPerWorkspace: betaLimits?.maxWorkflowsPerWorkspace ?? null,
    maxNodesPerWorkflow: betaLimits?.maxNodesPerWorkflow ?? 100,
    maxConcurrentJobsPerWorkspace: betaLimits?.maxConcurrentJobsPerWorkspace ?? null,
    monthlyRunsLimit: 100,
    externalWritesEnabled: false,
    liveBillingEnabled: false
  };
}
