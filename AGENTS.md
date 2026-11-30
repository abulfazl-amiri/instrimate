# AGENTS.md

## Project
- This is a pnpm monorepo: NestJS/Prisma/PostgreSQL/Redis API in `apps/server/`, Next.js web app in `apps/web/`, and shared code in `packages/`.
- Read the nearest README/package scripts before changing an area. Keep changes small and consistent with existing patterns.
- Use pnpm; do not replace it with npm or Yarn.

## Working rules
- Inspect the current code and worktree before editing. Preserve unrelated user changes.
- Prefer existing helpers and project conventions; add no speculative abstractions or dependencies.
- Keep types explicit, validation at boundaries, and errors clear. Do not use broad fallbacks or silently swallow failures.
- Update directly related docs and tests for behavior changes.
- Write tests only for server code, using integration tests only for now.
- Run the smallest relevant validation command, then expand if needed:
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test:integration`
  - `pnpm build`
- Never create a commit or pull request unless the user explicitly asks.
- When asked for a commit, write a clear message with only important details: a concise subject plus a short body for the key reason or behavior changed.
