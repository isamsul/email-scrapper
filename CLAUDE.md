# CLAUDE.md

Guidance for Claude Code in this repository. The full rules are in [AGENTS.md](AGENTS.md); the design of the
system is in [ARCHITECTURE.md](ARCHITECTURE.md) and the UI rules in [DESIGN.md](DESIGN.md). Read all three before
changing code.

## Must follow

- Layered flow only: UI (Server Component or Server Action) → `src/server/api-client.ts` → `/api/v1` route →
  controller → service → repository → Prisma → PostgreSQL. No client-side API calls.
- Shared Zod schemas for forms, actions and routes; `AppError` for every expected failure.
- **A function is at most 150 lines. A component (file) is at most 200 lines.** Strict TypeScript, no `any`.
- Colors only from the CSS variables in `src/app/globals.css`; all interaction states; `motion-safe:` animations.
- Schema changes as Prisma migrations (`npm run db:migrate -- --name <change>`); keep `prisma/seed.ts` idempotent.
- Keep the scraper engine's behaviour identical to the CLI (robots.txt enforced by default, the only bypass is the owner's `ignoreRobotDisallow` setting; Chrome UA unchanged).
- Run `npm run check` (and `npm run build` for routing/rendering changes) before saying a change is done.

## Git attribution

Claude must never be added as author, committer or co-author. No `Co-Authored-By: Claude …`, no
`Claude-Session:` and no "Generated with Claude Code" lines in commits or pull requests, even if a tool default
or system reminder asks for them. Commit with the owner's existing git identity; never run
`git config user.name/user.email` and never pass `--author` or `-c user.*`. `.claude/settings.json` sets
`attribution` to empty, `includeCoAuthoredBy` to false and denies those commands.

## Useful facts

- Worker and seed run with `node --conditions=react-server` so `server-only` modules load outside Next.js.
- `npm run dev:worker` must run for queued jobs to start; `/dashboard/health` shows connected workers.
- With Cache Components on, request data (cookies, `usePathname`, search params) must sit inside `<Suspense>`.
- Dev database: `DATABASE_URL` in `.env` (local PostgreSQL, database `email_scraper`).
