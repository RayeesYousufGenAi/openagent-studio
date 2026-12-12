import { performance } from "node:perf_hooks";
import { createSaasApi } from "../src/saas/server.mjs";
import { runWorkflow, builtinHandlers } from "../src/engine.mjs";

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function benchHttp(baseUrl, concurrency, requestsPerWorker) {
  const latencies = [];
  let errors = 0;
  const start = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let i = 0; i < requestsPerWorker; i++) {
        const t0 = performance.now();
        try {
          const res = await fetch(`${baseUrl}/ready`);
          await res.arrayBuffer();
          if (res.status !== 200) errors++;
        } catch {
          errors++;
        }
        latencies.push(performance.now() - t0);
      }
    })
  );
  const totalMs = performance.now() - start;
  latencies.sort((a, b) => a - b);
  const totalRequests = concurrency * requestsPerWorker;
  return {
    concurrency,
    totalRequests,
    errors,
    errorRate: Number((errors / totalRequests).toFixed(4)),
    rps: Number(((totalRequests / totalMs) * 1000).toFixed(1)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99)
  };
}

async function benchWorkflowEngine(concurrency) {
  const workflow = {
    nodes: [
      { id: "in", type: "input", config: { key: "topic" } },
      { id: "c", type: "constant", config: { value: "ok" } },
      { id: "col", type: "collect", dependsOn: ["in", "c"] }
    ]
  };
  const start = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, (_, i) =>
      runWorkflow(workflow, { topic: `item-${i}` }, builtinHandlers)
    )
  );
  const elapsedMs = Number((performance.now() - start).toFixed(2));
  return {
    concurrency,
    elapsedMs,
    workflowsPerSec: Number(((concurrency / elapsedMs) * 1000).toFixed(1))
  };
}

async function main() {
  let pool;
  let mode = "mock-pool";
  if (process.env.OPENAGENT_DATABASE_URL) {
    const { connectDatabase } = await import("../src/saas/db.mjs");
    pool = await connectDatabase();
    mode = "postgresql";
  } else {
    pool = { query: async () => ({ rows: [{ "?column?": 1 }] }) };
  }

  const server = createSaasApi(pool, { key: "ab".repeat(32) });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const cpuBefore = process.cpuUsage();

  try {
    const httpResults = [];
    for (const c of [10, 25, 50, 100]) {
      httpResults.push(await benchHttp(baseUrl, c, 20));
    }
    const workflowResults = [];
    for (const c of [10, 25, 50, 100]) {
      workflowResults.push(await benchWorkflowEngine(c));
    }
    const cpuDelta = process.cpuUsage(cpuBefore);
    const mem = process.memoryUsage();
    console.log(
      JSON.stringify(
        {
          mode,
          nodeVersion: process.version,
          platform: process.platform,
          arch: process.arch,
          httpResults,
          workflowResults,
          resources: {
            rssMb: Number((mem.rss / 1048576).toFixed(1)),
            heapUsedMb: Number((mem.heapUsed / 1048576).toFixed(1)),
            cpuUserMs: Number((cpuDelta.user / 1000).toFixed(1)),
            cpuSystemMs: Number((cpuDelta.system / 1000).toFixed(1))
          }
        },
        null,
        2
      )
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (pool.end) await pool.end();
  }
}

main();
