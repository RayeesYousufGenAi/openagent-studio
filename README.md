# OpenAgent Studio

**Created by Rayees Yousuf.**

Self-hosted visual AI workflow automation. Developer preview, single-process local workspace.

## Features
- Visual dependency graph, saved workflows, templates and execution history.
- Input, constant, collect, AI, approval and read-only integration execution.
- OpenAI, DeepSeek, Anthropic, Gemini and opt-in local Ollama adapters.
- Gmail profile, Google Sheets metadata, GitHub repository and Shopify shop read-only integrations.
- Human approval checkpoints, usage metadata, signed webhooks, durable schedules and explicit operator recovery.
- Optional encrypted storage and atomic local job finalization.

## Quick start
Requires Node.js 22+.

```sh
npm install
npm test
npm run demo
export OPENAGENT_TOKEN=$(openssl rand -hex 32)
echo "$OPENAGENT_TOKEN"
node src/start.mjs
```

Open http://127.0.0.1:3000 and enter the token. Keep it private. Use environment variables for provider credentials (OPENAI_API_KEY, DEEPSEEK_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY). Set OPENAGENT_OLLAMA=1 for local Ollama. Optional OPENAGENT_STORAGE_KEY must be 64 hex characters; back it up securely. Enable workers with OPENAGENT_SCHEDULER=1 or OPENAGENT_WEBHOOK_WORKER=1; configure OPENAGENT_WEBHOOK_SECRET for signed webhook requests.

## Validation
Phase 7 developer-preview acceptance: 27 automated and 3 Chromium browser tests passed. See [acceptance report](docs/PHASE-7-ACCEPTANCE.md), [API](docs/API.md) and [roadmap](docs/ROADMAP.md).

## Limitations
Not production-ready. Do not expose the local API publicly. No multi-user isolation or billing. Live provider calls, external exactly-once effects and comprehensive security/load testing remain unverified. Pending approval checkpoints and jobs may contain inputs and outputs; do not place secrets in workflow definitions. Storage is single-process. Licensing has not been selected.

Phase 8 focuses on workspace UX without changing execution semantics.
