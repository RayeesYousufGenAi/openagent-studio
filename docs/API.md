# Local API
Requires Node.js 22+. Generate a random token with openssl rand -hex 32 and set OPENAGENT_TOKEN before running node src/start.mjs. The server binds to localhost only.
GET /health returns health status.
POST /v1/run requires Authorization: Bearer TOKEN and Content-Type: application/json.
Body: {"workflow":{"nodes":[{"id":"a","type":"input"}]},"input":{"hello":"world"}}
Requests are limited to 64 KiB and 100 nodes. Only built-in handlers are enabled. No persistence, remote access, AI calls, or multi-user authorization yet. Do not expose publicly.
