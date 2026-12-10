# OpenAgent Studio

A self-hosted automation engine in early development. The current prototype executes dependency-ordered workflows with three built-in node types: input, constant and collect. It rejects cycles and missing dependencies before execution.

## Quick start
Requires Node.js 22 or later.

```sh
npm test
npm run demo
```

## Local API
```sh
export OPENAGENT_TOKEN=$(openssl rand -hex 32)
node src/start.mjs
```
See [API documentation](docs/API.md) and [roadmap](docs/ROADMAP.md).

## Status
Experimental, not production-ready. No AI integrations, persistence, visual editor, billing or public deployment yet. Do not expose the local API to the internet. Open-source licensing is not yet selected.
