# Meno-Digital-Services

Meno Digital Services, with Meno Digital Academy as its training division.

Phase 4 (current): accounts and roles, course management, public website, Paystack payments, enrollment, email verification, private video lessons on Mux and lesson progress. Assignments and the final assessment come in Phase 5.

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

## Payments and email

- Put your Paystack **test** secret key in `PAYSTACK_SECRET_KEY`. Without it, course pages show "Enrollment opens soon".
- With `RESEND_API_KEY` empty, emails (verification and password reset links) are printed in the terminal running `pnpm dev`. A key is required in production.
- When the site is online, set the Paystack webhook URL to `https://YOUR-DOMAIN/api/webhooks/paystack` and put the signing secret in `PAYSTACK_WEBHOOK_SECRET`.
- Access is only granted in `src/modules/payments/fulfil.ts`, after the payment is verified with Paystack.

## Video lessons

- Fill in the four `MUX_*` values in `.env`. Without them the app runs, but uploads are switched off.
- Videos are uploaded with a signed playback policy. Pages create short-lived playback tokens only after checking that the viewer may watch.
- An admin can mark a lesson as a free preview, which anyone can watch once the course is published.
