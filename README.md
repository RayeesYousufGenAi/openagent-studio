# OpenAgent Studio

**Visual AI workflow automation — created by [Rayees Yousuf](https://github.com/RayeesYousufGenAi).**

![Beta candidate](https://img.shields.io/badge/version-1.0.0--beta.1-blue)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-green)
![Release status](https://img.shields.io/badge/release-not%20approved-orange)

Build AI workflows, connect tools, introduce human approvals and manage execution from a visual workspace.

> Private package beta candidate. Production startup remains intentionally blocked pending release acceptance. No public hosted service or live billing is announced.

## Capabilities

| Area | Capabilities |
| --- | --- |
| Workflow builder | Visual dependency graph, templates, execution history and approval checkpoints |
| AI providers | OpenAI, DeepSeek, Anthropic, Gemini and opt-in local Ollama |
| Integrations | Read-only provider operations; experimental simulated approved writes |
| SaaS workspaces | PostgreSQL-backed accounts, memberships, roles, invitations and audit records |
| Automation | Durable jobs, schedules, signed webhooks and operator recovery |
| Account security | Email verification and password recovery with optional Resend delivery |
| Operations | Encrypted SaaS storage, readiness checks, container scans and backup restoration tests |

## Architecture

Two separate runtime modes share the workflow engine:

- **Legacy:** local single-process workspace, token authentication and local storage.
- **SaaS preview:** PostgreSQL-backed multi-user API and workspace UI, with a separate worker.

## Legacy quick start

Requires Node.js 22+.

```sh
npm install
npm test
npm run demo
export OPENAGENT_TOKEN=$(openssl rand -hex 32)
node src/start.mjs
```

Open http://127.0.0.1:3000 and enter the token from your local environment. Keep it private. Use environment variables for provider credentials (OPENAI_API_KEY, DEEPSEEK_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY). Set OPENAGENT_OLLAMA=1 for local Ollama. Optional OPENAGENT_STORAGE_KEY must be 64 hex characters; back it up securely. Enable workers with OPENAGENT_SCHEDULER=1 or OPENAGENT_WEBHOOK_WORKER=1; configure OPENAGENT_WEBHOOK_SECRET for signed webhook requests.

## SaaS local preview

Provision a disposable local PostgreSQL database and set its connection URL in your shell. Never use production data for preview tests.

```sh
npm install
export OPENAGENT_SAAS_STORAGE_KEY=$(openssl rand -hex 32)
export OPENAGENT_DATABASE_TLS=local-preview
node src/saas/start.mjs
```

Requires OPENAGENT_DATABASE_URL. Open http://127.0.0.1:3001 for the workspace or /beta for the beta landing page.

| Environment variable | Purpose |
| --- | --- |
| OPENAGENT_DATABASE_URL | PostgreSQL connection URL |
| OPENAGENT_SAAS_STORAGE_KEY | Persistent 64-character hex encryption key |
| OPENAGENT_DATABASE_TLS | verify-full for certificate verification; local-preview for disposable local testing |
| OPENAGENT_DATABASE_CA_PEM | Optional trusted CA for verified TLS |
| OPENAGENT_RESEND_API_KEY | Optional email delivery credential |
| OPENAGENT_EMAIL_FROM | Verified sender address; required together with email API key |
| OPENAGENT_SAAS_HOST | Bind address; defaults to loopback |
| PORT | SaaS port; defaults to 3001 |

Do not include SSL override parameters in the database URL when using verify-full. Configuring both email values enables mandatory email verification. Never commit credentials or expose preview mode publicly.

## Docker and validation

```sh
docker build -t openagent-legacy -f Dockerfile .
docker build -t openagent-saas -f Dockerfile.saas .
```

Both images have independent vulnerability scans and non-root checks. GitHub Actions also runs standard CI, PostgreSQL integration, runtime validation, dependency security and backup restoration. See [current workflow results](https://github.com/RayeesYousufGenAi/openagent-studio/actions); a passing historical run does not certify later commits.

## Documentation and release

- [Beta release candidate and mandatory acceptance gates](docs/BETA-RELEASE-CANDIDATE.md)
- [Deployment, monitoring and recovery guide](docs/DEPLOYMENT.md)
- [Environment template](.env.example) and [SaaS Compose template](compose.saas.yaml)
- [API documentation](docs/API.md)
- [Roadmap](docs/ROADMAP.md)
- [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)
- [Historical Phase 7 acceptance](docs/PHASE-7-ACCEPTANCE.md)

## Limitations

Production hosting, real email delivery, live provider behavior, load testing, legal policies and final operator acceptance remain subject to verification. External writes and live billing are not enabled for release. Do not place secrets in workflow definitions. Legacy storage remains single-process. Licensing has not been selected.

Created by Rayees Yousuf.
