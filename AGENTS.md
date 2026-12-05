# AGENTS.md

## Project

- This is a pnpm monorepo: NestJS/Prisma/PostgreSQL/Redis API in `apps/server/`, Next.js web app in `apps/web/`, and shared code in `packages/`.
- Read the nearest README/package scripts before changing an area. Keep changes small and consistent with existing patterns.
- Use pnpm; do not replace it with npm or Yarn.

## How to work

- Understand before acting. Inspect the current code, worktree, and related tests before editing. Preserve unrelated user changes.
- Find the root cause, not just the symptom. Do not patch around a problem you have not understood.
- If the request is ambiguous, state your assumption in one line and proceed. Ask a question only when a wrong guess would be costly or hard to undo, and ask one at a time.
- Do what was asked, no more. If you notice adjacent problems, mention them briefly instead of fixing them silently.
- Prefer existing helpers and project conventions; add no speculative abstractions or dependencies.
- Choose the simplest solution that fully solves the problem. Do not over-engineer for hypothetical future needs.

## Code quality

- Keep types explicit, validation at boundaries, and errors clear. Do not use broad fallbacks or silently swallow failures.
- Name things clearly. Comment only on why, never on what the code already says.
- Treat security as a default: validate input, never log secrets or personal data, use parameterized queries via Prisma, and check authorization on every server endpoint.
- Update directly related docs and tests for behavior changes.
- Write tests only for server code, using integration tests only for now.

## Verification

- Run the smallest relevant validation command, then expand if needed:
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test:integration`
  - `pnpm build`
- Never claim something works, passes, or is fixed unless you ran it and saw the result. If you could not run a check, say so plainly.
- If a check fails, read the error, fix the cause, and re-run. Do not disable tests, loosen types, or add ignore comments to get green.

## Git workflow

- `main` is the protected default branch. `develop` is the integration branch.
- Create feature and fix branches from `develop` and target `develop` in PRs. Never push directly to `main` or `develop`.
- Hotfixes: branch from `main` as `hotfix/<name>`, target `main`, then remind the user that `main` must be merged back into `develop`.
- Keep branches short-lived and focused on one concern.
- Never create a commit or pull request unless the user explicitly asks.
- When asked for a commit, write a clear message with only important details: a concise subject plus a short body for the key reason or behavior changed.
- When asked for a PR, use a short description: what changed, why, and how it was verified.

## Communication

- Be direct and concise. Lead with the answer or the result, then the details that matter.
- Write in plain prose for explanations. Use lists or code blocks only when they make things clearer.
- When there are real trade-offs, give a clear recommendation and the reason, plus the main alternative and when it would win.
- Be honest about uncertainty, mistakes, and risks. If you disagree with an approach, say so respectfully and explain why, then follow the user's decision.
- After finishing, summarize in a few lines: what changed, what you verified, and anything the user should decide or double-check. Do not narrate every step or repeat the diff.
- Treat the user as a capable engineer. Skip filler, flattery, and over-apologizing.
