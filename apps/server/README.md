# Instrimate API

The Instrimate API is built with NestJS, PostgreSQL, Prisma, and Redis.
The running application currently provides authentication and user management.

## Tech Stack

- Node.js 24 and TypeScript
- NestJS
- REST for authentication
- GraphQL for users
- PostgreSQL and Prisma
- Redis for sessions and short-lived tokens
- Argon2 for password hashing
- Mailpit over SMTP for local email

## Architecture

```text
apps/server/
├── src/common/         Shared errors, guards, validation
├── src/database/       Prisma module and service
├── src/features/auth/  REST authentication
├── src/features/users/ GraphQL user operations
├── src/infrastructure/ Email and Redis
└── test/               Integration tests
```

## Setup and run

From the repository root:

```bash
cp apps/server/.env.example apps/server/.env
docker compose --env-file apps/server/.env up -d
pnpm --filter ./apps/server db:push
pnpm dev:server
```

Mailpit captures local email at http://127.0.0.1:8025.
The server is available at http://127.0.0.1:3000.
Full workspace setup is in the [root README](../../README.md).

## API

Authentication routes use `/api/v1/auth`. GraphQL is available at
`/graphql`. Protected operations require:

```text
Authorization: Bearer <access-token>
```

### Authentication

```text
POST /api/v1/auth/signup
POST /api/v1/auth/verify-email
POST /api/v1/auth/resend-verification
POST /api/v1/auth/signin
POST /api/v1/auth/logout
POST /api/v1/auth/refresh
POST /api/v1/auth/password/forgot
POST /api/v1/auth/password/reset
POST /api/v1/auth/confirm-password
```

`POST /api/v1/auth/resend-verification` returns:

```json
{
  "message": "If the account needs verification, a code has been sent",
  "retryAfterSeconds": 60
}
```

`retryAfterSeconds` is the remaining resend cooldown. The response also
includes the standard `Retry-After` header while a cooldown is active.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:3028b3bd40dede3f348000d327337cd21fabaeb940f87a0173e56e1658ecc863 -->

### Pro waitlist

`POST /api/v1/waitlist` accepts a JSON body with an `email` field and requires no
account. It returns `204 No Content` after storing the address in PostgreSQL or
if it is already registered. Invalid email addresses return `422`.

<!-- /coderabbit-ai-generated:v1 -->

### Users

Available GraphQL operations include:

- `me`, `updateMe`, `changeMyPassword`, `deleteMe`
- `mySessions`, `revokeSession`, `revokeSessions`
- Admin-only `users`, `user`, `updateUser`, `deleteUser`, `updateUserRole`

### Students

Teachers can manage their own student records with `students`, `student`,
`createStudent`, `updateStudent`, and `deleteStudent`. Student lists support
name search and pagination. Phone fields accept an optional leading `+` and
7 to 15 digits.

### Class schedules

Teachers can create daily, weekly, and monthly recurring class schedules
independently of individual sessions. Schedule timestamps use an IANA timezone
and stored occurrences are generated in UTC.

Available GraphQL operations include:

- `classSchedules`, `classSchedule`, `createClassSchedule`,
  `updateClassSchedule`, `cancelClassSchedule`, and `deleteClassSchedule`
- `generateClassScheduleOccurrences` for an idempotent bounded-horizon refresh

Occurrence generation creates at most 180 days of future sessions. Repeated
generation is safe: `(scheduleId, occurrenceKey)` prevents duplicate sessions.
Generated sessions have no default topic. Teachers can assign and change each
session topic independently through the existing `updateClassSession` operation.
Existing and manually created sessions remain standalone with no schedule
relationship.

### Teacher dashboard

The authenticated `teacherDashboard(filter: TeacherDashboardFilterInput!)`
query accepts UTC `from` and `to` timestamps for one local calendar day. The
caller should calculate those boundaries in the teacher's local timezone,
including daylight-saving transitions. The result includes active-class and
unique-enrolled-student counts, sessions in that day with per-session
attendance counts, and the next scheduled session across active classes.

Recurring schedules can be created, edited, cancelled, deleted, and refreshed
from each class's web page. Creating or editing a schedule also generates
occurrences within the existing 180-day horizon.

Schema details are generated in `apps/server/schema.gql` at startup.

## Commands

```bash
pnpm dev:server
pnpm --filter ./apps/server build
pnpm --filter ./apps/server start
pnpm --filter ./apps/server typecheck
pnpm --filter ./apps/server lint
pnpm test:integration
pnpm test:integration:coverage
```

## Deploy on Render

Create a Render Web Service for this repository with the repository root as its
root directory and deploy production from `main`. Create a Render PostgreSQL
database and a Redis-compatible Key Value service separately, preferably in the
same region as the Web Service.

Configure the Web Service with:

```text
Build command:       corepack enable && pnpm install --frozen-lockfile && pnpm --filter ./apps/server db:generate && pnpm --filter ./apps/server build
Start command:       pnpm --filter ./apps/server start
Pre-deploy command:  pnpm --filter ./apps/server db:deploy
Health check path:   /api/v1/healthz
```

Pre-deploy commands depend on the Render service plan. If unavailable, run
migrations as a separate deployment step before promoting the new application
version. Configure Render to deploy only after the GitHub Actions CI checks
pass.

Set these variables in the Render Web Service environment, not in a committed
`.env` file:

- `DATABASE_URL`: the PostgreSQL service's internal connection URL
- `REDIS_URL`: the Key Value service's internal connection URL
- `NODE_ENV`: `production`
- `JWT_SECRET`: a newly generated, strong secret
- `CLIENT_URL` and `CORS_ORIGINS`: the deployed web app's origin(s)
- Production email-provider settings

The initial Prisma migration creates the schema for a new, empty database. If
the production database already has tables created with `db:push`, baseline its
migration history before running `db:deploy`; do not apply the initial
migration directly to that database. Back up the database before production
migrations.
