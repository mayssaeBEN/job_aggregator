# CI/CD and staging preparation

## Scope

This document covers the 28 July backend/infrastructure preparation work:

- Docker API runtime checks.
- GitHub Actions CI for frontend, backend, MySQL and Docker smoke validation.
- Staging readiness notes without claiming a real staging deployment.

## Docker baseline

The backend image uses a multi-stage Node 22 build:

- `dependencies`: installs backend dependencies with `npm ci`.
- `build`: runs Prisma generation and TypeScript build.
- `runtime`: installs production dependencies only, copies `dist`, runs as the non-root `node` user.

Runtime health is checked at `/api/health` both from `compose.yaml` and from the Docker image `HEALTHCHECK`.

The Compose stack validates the expected boot order:

- MySQL starts first and must pass `mysqladmin ping`.
- Migrations run after MySQL is healthy.
- API starts after MySQL is healthy and migrations are complete.
- Seed can be run with the `tools` profile or directly as `docker compose run --rm seed`.

## Local Docker validation

Do not commit a real `.env.docker`; it is ignored by Git. Use `.env.docker.example` as the template.

Expected local validation sequence:

```bash
docker compose --env-file .env.docker config
docker compose --env-file .env.docker build --no-cache
docker compose --env-file .env.docker up -d mysql migrate api
curl -fsS http://127.0.0.1:${API_PORT:-3000}/api/health
docker compose --env-file .env.docker run --rm seed
docker compose --env-file .env.docker down -v
```

An abnormal run is identifiable through non-zero CI steps, Docker healthcheck failures, `docker compose ps`, and the API/MySQL/migration logs printed by the workflow.

## CI pipeline

`.github/workflows/ci.yml` runs on pull requests and pushes targeting `dev` or `main`.

The frontend job installs dependencies, builds the Vite app and audits runtime dependencies. It fails on critical advisories and still prints high advisories in the CI logs.

The backend job installs dependencies, generates the Prisma client inside the lint step, checks that `src/generated/prisma/client.ts` exists, runs lint, typecheck, build, unit/in-memory integration tests, applies Prisma migrations to MySQL 8.4, seeds the database, runs MySQL integration tests with the same seeded user password and audits runtime dependencies.

The Docker job validates `compose.yaml`, rebuilds images without cache, starts the
frontend, API, migrations, seed and MySQL, waits for both healthchecks, smoke-tests
the API and React routes, then shuts the stack down with volumes removed.

Branch protection still needs to be configured in GitHub settings if the team wants this CI workflow to block merges automatically.

## Known audit follow-up

On 28 July, `npm audit --omit=dev` still reports high React Router advisories on the latest published `react-router-dom` version (`7.18.1`). Downgrading to the npm-suggested `7.11.0` reintroduces older React Router advisories, so the frontend CI audit currently fails only on critical issues until a patched release or a frontend owner decision is available.

## Staging readiness

No real staging deployment is configured in this repository yet. A real staging environment still requires an agreed hosting target and secrets managed outside Git:

- `DATABASE_URL`
- `JWT_SECRET`
- `FRONTEND_ORIGIN`
- `COOKIE_SECURE=true`
- `MYSQL_DATABASE`
- `MYSQL_USER`
- `MYSQL_PASSWORD`
- `MYSQL_ROOT_PASSWORD`
- `SEED_USER_PASSWORD`
- `WELOVEDEVS_API_KEY` (a non-secret placeholder is sufficient for smoke tests that do not collect offers)

The production/staging API must keep `NODE_ENV=production`, use HTTPS `FRONTEND_ORIGIN`, use a strong JWT secret, and keep secure cookies enabled.
