# AGENTS.md

Rules for every contributor, human or AI agent, working in this repository. Read these first:

- [ARCHITECTURE.md](ARCHITECTURE.md): layers, folder structure, API contract, database, worker and queue,
  security, ADRs, and the **frontend and backend checklists** and **definition of done**.
- [DESIGN.md](DESIGN.md): tokens, components, interaction states, motion, layout and writing rules.

## What this is

A Next.js 16 + Prisma 7 (PostgreSQL) application that scrapes business emails from uploaded CSV lists of
websites. Two processes from one codebase: the web app (`npm run dev` / `npm run start`) and the scrape worker
(`npm run dev:worker` / `npm run start:worker`). The scraper engine in `src/modules/scraper/engine` is ported from the
command-line scraper kept in `legacy-cli/`; keep its behaviour identical (robots.txt is respected by default; the only bypass is the owner's `ignoreRobotDisallow` setting, don't widen it;
the Chrome user agent stays, the naming rules are the owner's decisions).

## Commands

```bash
npm install                     # also generates the Prisma client and installs the git hooks
npm run db:migrate -- --name <change>  # after editing prisma/schema.prisma (development)
npm run db:seed                     # admin user from ADMIN_EMAIL / ADMIN_PASSWORD, config row, default category
npm run dev & npm run dev:worker       # web on :3000 and the worker
npm run check                       # typecheck + lint + format check
npm run build && npm run build:worker  # production builds (.next/standalone, dist/worker.mjs)
npm run docker:up                   # the whole stack in Docker (2 GB)
npm run db:import-sqlite -- --file=legacy-cli/results/db/scraper.db [--write]   # one-time import of the CLI's results
```

## Hard rules

1. **Layers**: UI → Server Action / Server Component → API client → route handler → controller → service →
   repository → Prisma. No client-side API calls; no Prisma outside repositories (and the worker's queue/store
   repositories). Lint enforces the import boundaries.
2. **Validation**: one Zod schema per input, shared by the form, the Server Action and the route.
3. **Errors**: throw `AppError`; never return raw errors or stack traces.
4. **Code limits**: a function is at most **150 lines**; a component file is at most **200 lines**. No `any`.
5. **Database**: schema changes only as reviewed Prisma migrations; never hand-edit the database. The old
   SQLite file is only ever opened read-only.
6. **Styling**: only the design tokens (CSS variables); every interactive element has hover, focus-visible,
   active and disabled states; respect `prefers-reduced-motion`.
7. **Docs**: update ARCHITECTURE.md / DESIGN.md when a change affects them.
8. **Git**: conventional commits (commitlint), hooks run lint-staged and the typecheck. **Claude (or any AI
   tool) is never the author, committer or co-author**: no `Co-Authored-By: Claude`, no "Generated with
   Claude Code" lines in commits or pull requests. Commit with the owner's git identity; never change
   `git config user.*` or pass `--author`. `.claude/settings.json` sets the attribution to empty and denies
   those commands.
9. **No GitHub workflows**: checks run locally at commit time only.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
