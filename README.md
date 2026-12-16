# Meno-Digital-Services

Meno Digital Services, with Meno Digital Academy as its training division.

Phase 2 (current): accounts and roles, course management for admins and instructors, and the public website (`/`, `/academy` and course pages). Payments, enrollment and video come in later phases.

## Stack

Next.js 16 (App Router), React 19, TypeScript 6, Tailwind CSS 4, PostgreSQL, Prisma 7, Better Auth.

## Setup

You need Node.js 22.12+ or 24, pnpm 10 and a free [Neon](https://neon.com) database.

1. Install packages: `pnpm install`
2. Copy `.env.example` to `.env` and fill in the three values (instructions are in the file).
3. Create the database tables: `pnpm db:deploy`
4. Start the app: `pnpm dev`, then open http://localhost:3000

## Making someone an admin or instructor

Everyone who signs up is a student. Ask the person to sign up, then run:

```bash
pnpm user:role person@example.com ADMIN
pnpm user:role person@example.com INSTRUCTOR
```

This needs access to the database, so only the project owner can do it. An invite screen for admins comes in a later phase.

## Commands

| Command           | What it does                                                |
| ----------------- | ----------------------------------------------------------- |
| `pnpm dev`        | Run locally                                                 |
| `pnpm lint`       | Check code style and common mistakes                        |
| `pnpm typecheck`  | Check TypeScript types                                      |
| `pnpm build`      | Production build                                            |
| `pnpm format`     | Auto-format the code                                        |
| `pnpm db:migrate` | Create a new migration after editing `prisma/schema.prisma` |
| `pnpm db:studio`  | Browse the database                                         |

## Project structure

- `src/app/` pages and URLs
- `src/modules/` business logic, one folder per area
- `src/components/` shared UI
- `src/lib/` database client and environment checks
- `prisma/` database schema and migrations

Protected pages call `requireRole()` from `src/modules/auth/guards.ts`. Do the same in every new protected page, server action and API route.
