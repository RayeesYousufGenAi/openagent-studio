import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { databaseOptions } from "../src/saas/db.mjs";
import { createEmailDelivery } from "../src/saas/email.mjs";

const ALLOWED_HOSTS = new Set(["127.0.0.1", "0.0.0.0", "::1"]);

function isPlaceholderHexKey(key) {
  return /^(.)\1{63}$/i.test(key);
}

function validatePortAndHost(env, failures) {
  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    failures.push("Application PORT must be an integer between 1 and 65535");
  }
  const host = env.OPENAGENT_SAAS_HOST ?? "127.0.0.1";
  if (!ALLOWED_HOSTS.has(host)) {
    failures.push("OPENAGENT_SAAS_HOST must be an allowed bind address (127.0.0.1, 0.0.0.0, or ::1)");
  }
}

function validateStorageKey(env, failures) {
  const key = env.OPENAGENT_SAAS_STORAGE_KEY ?? "";
  if (!/^[a-f0-9]{64}$/i.test(key) || isPlaceholderHexKey(key)) {
    failures.push("OPENAGENT_SAAS_STORAGE_KEY must be a non-trivial 64-character hex key");
  }
}

function validateDatabase(env, failures) {
  if (env.OPENAGENT_DATABASE_TLS !== "verify-full") {
    failures.push("OPENAGENT_DATABASE_TLS must be set to verify-full for production");
    return;
  }
  try {
    databaseOptions(env);
    const url = new URL(env.OPENAGENT_DATABASE_URL);
    if (!url.username || !url.password || url.pathname.length < 2) {
      failures.push("OPENAGENT_DATABASE_URL must include dedicated credentials and database name");
    }
  } catch (err) {
    const msg = err?.message || "Invalid database configuration";
    failures.push(`Database configuration invalid: ${msg}`);
  }
}

function validateEmail(env, failures) {
  try {
    createEmailDelivery({
      apiKey: env.OPENAGENT_RESEND_API_KEY,
      from: env.OPENAGENT_EMAIL_FROM
    });
  } catch {
    failures.push("OPENAGENT_RESEND_API_KEY and OPENAGENT_EMAIL_FROM must both be valid");
  }
}

function validatePublicOrigin(env, failures) {
  const raw = env.OPENAGENT_PUBLIC_ORIGIN;
  if (!raw) {
    failures.push("OPENAGENT_PUBLIC_ORIGIN must be configured with an HTTPS origin");
    return;
  }
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      failures.push("OPENAGENT_PUBLIC_ORIGIN must be a clean https:// origin without credentials, path, query, or hash");
    } else if (["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname.toLowerCase())) {
      failures.push("OPENAGENT_PUBLIC_ORIGIN must not point to a loopback address");
    }
  } catch {
    failures.push("OPENAGENT_PUBLIC_ORIGIN must be a valid https:// URL");
  }
}

export function preflight(env = process.env) {
  const failures = [];
  validatePortAndHost(env, failures);
  validateStorageKey(env, failures);
  validateDatabase(env, failures);
  validateEmail(env, failures);
  validatePublicOrigin(env, failures);
  return {
    configurationValid: failures.length === 0,
    failures,
    releaseApproved: false,
    liveConnectivityVerified: false,
    betaStatus: "1.0.0-beta.1 (not approved for public release)"
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = preflight();
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.configurationValid ? 0 : 1;
}
