<div align="center">

<img src="assets/banner.png" alt="OpenAgent Studio — Visual AI Workflow Automation by Rayees Yousuf" width="100%">

<p><img src="assets/logo.png" alt="OpenAgent Studio logo" width="84"></p>

# OpenAgent Studio

### Build AI workflows. Connect your tools. Stay in control.

A visual AI automation platform for developers, teams and automation enthusiasts.

Created by **[Rayees Yousuf](https://github.com/RayeesYousufGenAi)**

![Version](https://img.shields.io/badge/version-1.0.0--beta.1-blue)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933)
![PostgreSQL](https://img.shields.io/badge/database-PostgreSQL-4169E1)
![Docker](https://img.shields.io/badge/containers-Docker-2496ED)
![Status](https://img.shields.io/badge/status-beta%20candidate-orange)

[Quick start](#legacy-quick-start) · [Features](#capabilities) · [Architecture](#architecture) · [Documentation](#documentation-and-release) · [Roadmap](docs/ROADMAP.md)

</div>

> **Release status:** Development beta candidate. Local experimentation is supported; public production deployment is not yet approved. No hosted service, live billing or open-source license is currently announced.

## Why OpenAgent Studio?

Build repeatable AI-powered processes without coupling every workflow to a single model provider. Combine visual workflow design, tool integrations, human approval checkpoints and execution history in one workspace.

### Example use cases

- Research and summarize information with AI.
- Retrieve supported provider data and transform it into structured outputs.
- Build scheduled internal reporting workflows.
- Prototype human-in-the-loop automation with simulated approved writes.
- Experiment locally with Ollama or configured cloud AI providers.

These are illustrative workflow patterns, not guarantees of turnkey templates or live external write support.

## Screenshots

| Beta Landing Page (Desktop 1440px) | Beta Landing Page (Mobile 390px) | Workspace Console (`saas.html`) |
| --- | --- | --- |
| ![Beta Desktop](assets/screenshots/beta-desktop.png) | ![Beta Mobile](assets/screenshots/beta-mobile.png) | ![Studio Console](assets/screenshots/studio-desktop.png) |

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

### Runtime overview

```mermaid
flowchart TD
    U[Browser workspace] --> A[Node.js API]
    A --> E[Workflow engine]
    E --> P[AI providers]
    E --> I[Read-only integrations]
    E --> H[Human approval checkpoints]
    A --> D[(PostgreSQL)]
    W[Background worker] --> D
    W --> E
```

The diagram describes SaaS preview mode. Legacy mode uses local storage instead.

## Technology stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 22+ / JavaScript ES modules |
| Interface | Browser-based visual workspace |
| Persistence | Local storage or PostgreSQL |
| Automation | Workflow engine, durable jobs and schedules |
| Infrastructure | Docker, Docker Compose, reverse proxy |
| Quality | Node test runner, Playwright, GitHub Actions, Trivy |

## Legacy quick start

Requires Node.js 22+.

```sh
npm ci
npm test
npm run demo
export OPENAGENT_TOKEN=$(openssl rand -hex 32)
node src/start.mjs
```

Open http://127.0.0.1:3000 and enter the token from your local environment. Keep it private. Use environment variables for provider credentials (OPENAI_API_KEY, DEEPSEEK_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY). Set OPENAGENT_OLLAMA=1 for local Ollama. Optional OPENAGENT_STORAGE_KEY must be 64 hex characters; back it up securely. Enable workers with OPENAGENT_SCHEDULER=1 or OPENAGENT_WEBHOOK_WORKER=1; configure OPENAGENT_WEBHOOK_SECRET for signed webhook requests.

## SaaS local preview

Provision a disposable local PostgreSQL database and set its connection URL in your shell. Never use production data for preview tests.

```sh
npm ci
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
| OPENAGENT_TRUST_PROXY | Set to `1` behind a trusted reverse proxy for rate limiting |
| OPENAGENT_BETA_INVITE_CODE | Optional invite code required on registration |
| OPENAGENT_BETA_MAX_* | Optional server-side caps (`USERS`, `WORKSPACES_PER_USER`, `WORKFLOWS`, `NODES`, `CONCURRENT_JOBS`) |

Do not include SSL override parameters in the database URL when using verify-full. Configuring both email values enables mandatory email verification. Run `npm run preflight` to validate candidate production settings offline. Never commit credentials or expose preview mode publicly.

## Docker and validation

```sh
docker build -t openagent-legacy -f Dockerfile .
docker build -t openagent-saas -f Dockerfile.saas .
```

Both images have independent vulnerability scans and non-root checks. GitHub Actions also runs standard CI, PostgreSQL integration, runtime validation, dependency security and backup restoration. See [current workflow results](https://github.com/RayeesYousufGenAi/openagent-studio/actions); a passing historical run does not certify later commits.

## Quality and release readiness

| Validation | Evidence (`main` @ `e23e3dd`) |
| --- | --- |
| Standard CI | [Main run](https://github.com/RayeesYousufGenAi/openagent-studio/actions/runs/49312608005) |
| PostgreSQL and browser integration | [Main run](https://github.com/RayeesYousufGenAi/openagent-studio/actions/runs/49312607733) |
| Container security | [Main run](https://github.com/RayeesYousufGenAi/openagent-studio/actions/runs/49312607885) |
| Dependency security | [Main run](https://github.com/RayeesYousufGenAi/openagent-studio/actions/runs/49312608091) |
| Runtime validation | [Main run](https://github.com/RayeesYousufGenAi/openagent-studio/actions/runs/49312608044) |
| Backup restoration | [Main run](https://github.com/RayeesYousufGenAi/openagent-studio/actions/runs/49312607717) |

All six workflows passed on `main` (`e23e3dd`). See [Final release report](docs/FINAL-RELEASE-REPORT.md) and [Final beta acceptance report](docs/FINAL-BETA-ACCEPTANCE.md) for test evidence and mock-pool benchmark limitations.

## Roadmap to public beta

- [x] Visual workflow engine and local runtime
- [x] Multi-user SaaS preview and durable worker
- [x] Approval checkpoints and simulated writes
- [x] Container, security and backup validation workflows
- [x] Atomic DB beta quotas, 30-day retention cleanup, and desktop/mobile UI screenshot inspection
- [ ] Real PostgreSQL load testing on target host
- [ ] Verified hosting, HTTPS, transactional email and operational backups
- [ ] Legal policies, license selection and explicit production acceptance

## Documentation and release

- [Master launch checklist](docs/MASTER-LAUNCH-CHECKLIST.md)
- [Zero-budget deployment guide](docs/ZERO-BUDGET-DEPLOYMENT.md)
- [Production operations and recovery](docs/PRODUCTION-OPERATIONS.md)
- [Security audit](docs/SECURITY-AUDIT.md) · [SEO audit](docs/SEO-AUDIT.md)
- [Launch campaign drafts](docs/LAUNCH-CAMPAIGN.md)
- [Public beta launch checklist](docs/PUBLIC-BETA-LAUNCH.md)
- [Final release report](docs/FINAL-RELEASE-REPORT.md)
- [Final beta acceptance report](docs/FINAL-BETA-ACCEPTANCE.md)
- [Beta release candidate and mandatory acceptance gates](docs/BETA-RELEASE-CANDIDATE.md)
- [Deployment, monitoring and recovery guide](docs/DEPLOYMENT.md)
- [Environment template](.env.example) and [SaaS Compose template](compose.saas.yaml)
- [API documentation](docs/API.md)
- [Roadmap](docs/ROADMAP.md)
- [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)
- [Historical Phase 7 acceptance](docs/PHASE-7-ACCEPTANCE.md)

## Limitations

Production hosting, real email delivery, live provider behavior, load testing, legal policies and final operator acceptance remain subject to verification. External writes and live billing are not enabled for release. Do not place secrets in workflow definitions. Legacy storage remains single-process. Licensing has not been selected.

## Contributing and support

Read [CONTRIBUTING.md](CONTRIBUTING.md) before proposing changes. Use [GitHub Issues](https://github.com/RayeesYousufGenAi/openagent-studio/issues) for reproducible non-sensitive bugs and feature requests. Follow [SECURITY.md](SECURITY.md) for vulnerability reporting. Never include credentials or customer data in reports.

## License

A software license has not yet been selected. Repository access does not imply permission to redistribute or commercially reuse the code.

---

<div align="center">

**OpenAgent Studio** · Created by [Rayees Yousuf](https://github.com/RayeesYousufGenAi)

</div>
