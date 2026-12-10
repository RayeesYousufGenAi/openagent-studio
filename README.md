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
Open http://127.0.0.1:3000 and enter the generated token. Saved workflow definitions and the latest 100 run metadata records persist in .openagent-data/ (single process only). Do not store secrets in workflow definitions. Run inputs and outputs are not persisted in history.

See [API documentation](docs/API.md) and [roadmap](docs/ROADMAP.md).

## Status
Experimental, not production-ready. No AI integrations, billing or public deployment yet. Do not expose the local API to the internet. Open-source licensing is not yet selected.

## Visual editor
Add input, constant or collect nodes. Drag nodes on the canvas to position them. Select a node, choose its dependencies and apply configuration to create connections. Load the sample template to explore a three-node workflow. Save creates a new stored workflow; reopening saved drafts and touch dragging are not implemented yet. The editor rejects cyclic connections.
