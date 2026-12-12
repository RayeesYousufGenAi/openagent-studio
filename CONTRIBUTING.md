# Contributing to OpenAgent Studio

**OpenAgent Studio** is created by [Rayees Yousuf](https://github.com/RayeesYousufGenAi).

> Note: The package is currently `private: true` and licensing has not yet been selected. External contributions are subject to repository owner approval.

## Development Workflow

1. Create a feature branch from `main` (never push directly to `main`).
2. Keep changes focused and preserve both **Legacy mode** (`src/start.mjs`) and **SaaS mode** (`src/saas/start.mjs`).
3. Never commit secrets, `.env` files, or real API keys.
4. Run tests and preflight checks before opening a Pull Request:
   ```sh
   npm test
   npm run demo
   ```
5. Ensure all six GitHub Actions workflows pass on your Pull Request.
