# Instrimate

Instrimate is a pnpm monorepo containing the NestJS API, Next.js web app, and Expo mobile app.

```text
apps/server/  NestJS API
apps/web/     Next.js web app
apps/mobile/  Expo / React Native mobile app
packages/     Shared workspace code
```

## Prerequisites

- Node.js 24 or newer
- pnpm, installed through Corepack
- Docker Compose

## Setup

```bash
corepack enable
pnpm install
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env
```

Edit `apps/server/.env`, especially `POSTGRES_PASSWORD` and `JWT_SECRET`, then
start the infrastructure:

```bash
docker compose --env-file apps/server/.env up -d
pnpm --filter ./apps/server db:push
```

## Run locally

Run both applications:

```bash
pnpm dev
```

- API: http://localhost:3000
- Web: http://localhost:3001
- Mailpit: http://localhost:8025
- GraphQL: http://localhost:3000/graphql

Or run one application:

```bash
pnpm dev:server
pnpm dev:web
pnpm dev:mobile
```

The mobile app starts over the local network by default, so the phone and
computer need to be on the same network. Start it with `pnpm dev:mobile`, then
scan the displayed QR code in Expo Go.

For a network-separated device, use `pnpm --filter ./apps/mobile start:tunnel`.
This requires either an authenticated Expo tunnel or a separately configured
tunnel provider.

Stop the infrastructure with:

```bash
docker compose down
```

## Common commands

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test:integration
pnpm test:integration:coverage
pnpm test:integration:watch
```

## Run the integration tests

Start PostgreSQL and Redis, then run:

```bash
pnpm test:integration
```

Use `pnpm test:integration:coverage` to run the same suite with coverage
thresholds and generate an LCOV report.

The suite uses isolated test targets derived from the development settings:

- PostgreSQL database: `<development database name>_test`
- Redis database: index `15`
- Email: in-memory, not Mailpit

Override them with `TEST_DATABASE_URL` and `TEST_REDIS_URL`. The suite refuses
databases not ending in `_test` and Redis database `0`.

## View the database

```bash
pnpm --filter ./apps/server exec prisma studio
```

Open http://localhost:5555. Prisma Studio manages PostgreSQL only.

## Workspace dependencies

```bash
pnpm --filter ./apps/server add <package>
pnpm --filter ./apps/server add -D <package>
pnpm add -Dw <root-development-tool>
pnpm install
```
