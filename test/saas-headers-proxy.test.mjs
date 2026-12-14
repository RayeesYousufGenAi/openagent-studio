import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createSaasApi, clientAddress } from "../src/saas/server.mjs";

test("clientAddress respects trustProxy only when explicitly enabled and resists XFF spoofing", () => {
  const req = {
    headers: { "x-forwarded-for": "198.51.100.99, 203.0.113.10" },
    socket: { remoteAddress: "127.0.0.1" }
  };
  assert.equal(clientAddress(req, false), "127.0.0.1");
  assert.equal(clientAddress(req, true), "203.0.113.10");
  assert.equal(clientAddress({ headers: {}, socket: { remoteAddress: "127.0.0.2" } }, true), "127.0.0.2");
});

test("SaaS server sets security headers and handles query params on static routes", async () => {
  const pool = { query: async () => ({ rows: [{ "?column?": 1 }] }) };
  const server = createSaasApi(pool, { key: "ab".repeat(32) });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const port = server.address().port;
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("x-frame-options"), "DENY");
    assert.equal(health.headers.get("referrer-policy"), "no-referrer");
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.match(health.headers.get("permissions-policy") ?? "", /camera=\(\)/);
    assert.match(health.headers.get("x-robots-tag") ?? "", /noindex/);

    const beta = await fetch(`http://127.0.0.1:${port}/beta?ref=github`);
    assert.equal(beta.status, 200);
    assert.equal(beta.headers.get("x-frame-options"), "DENY");
    assert.match(beta.headers.get("x-robots-tag") ?? "", /noindex/);

    const favicon = await fetch(`http://127.0.0.1:${port}/favicon.svg`);
    assert.equal(favicon.status, 200);
    assert.equal(favicon.headers.get("content-type"), "image/svg+xml");

    const robots = await fetch(`http://127.0.0.1:${port}/robots.txt`);
    assert.equal(robots.status, 200);
    assert.match(await robots.text(), /Disallow: \//);

    const sitemap = await fetch(`http://127.0.0.1:${port}/sitemap.xml`);
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get("content-type") ?? "", /application\/xml/);

    const missingHtml = await fetch(`http://127.0.0.1:${port}/does-not-exist`, { headers: { Accept: "text/html" } });
    assert.equal(missingHtml.status, 404);
    assert.match(missingHtml.headers.get("content-type") ?? "", /text\/html/);
    assert.match(await missingHtml.text(), /404 NOT FOUND/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("SaaS worker rejects invalid key and blocks production startup before DB connect", () => {
  for (const [env, expected] of [
    [{ OPENAGENT_SAAS_STORAGE_KEY: "bad" }, /Worker encryption key required/],
    [{ OPENAGENT_SAAS_STORAGE_KEY: "ab".repeat(32), NODE_ENV: "production" }, /Production SaaS worker startup blocked/]
  ]) {
    const res = spawnSync(process.execPath, ["src/saas/worker.mjs"], {
      env: { PATH: process.env.PATH, ...env },
      encoding: "utf8",
      timeout: 5000
    });
    assert.equal(res.status, 1);
    assert.match(res.stderr, expected);
  }
});
