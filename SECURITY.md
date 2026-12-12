# Security Policy

**OpenAgent Studio** — created by [Rayees Yousuf](https://github.com/RayeesYousufGenAi).

## Supported Versions

| Version | Status |
| --- | --- |
| `1.0.0-beta.1` | Private beta candidate (pre-release; `NODE_ENV=production` intentionally blocked) |

## Reporting a Vulnerability

Please do **not** open public GitHub issues for suspected security vulnerabilities.

Instead, contact the maintainer privately via GitHub security advisories or the owner's confirmed contact channel once published. Include:

- A clear description of the issue and affected component (`src/start.mjs`, `src/saas/*`, `db/migrations/*`, etc.).
- Steps to reproduce or a minimal proof of concept.
- Potential impact (e.g., cross-tenant access, credential leakage, authentication bypass).

## Security Controls in Place

- Salted password hashing and hashed opaque session tokens (`src/saas/auth.mjs`).
- Workspace-scoped RBAC (`owner`, `admin`, `editor`, `viewer`) and tenant isolation.
- Encrypted SaaS credentials and job payloads (`OPENAGENT_SAAS_STORAGE_KEY`).
- Verified PostgreSQL TLS (`OPENAGENT_DATABASE_TLS=verify-full`) with URL override rejection (`src/saas/db.mjs`).
- External write operations disabled by default behind an explicit approval ledger (`src/saas/approved-write.mjs`).
- Automated dependency, container, and PostgreSQL CI checks (`.github/workflows/`).
