# Meno-Digital-Services

Meno Digital Services, with Meno Digital Academy as its training division.

Phase 9+ (current): accounts and roles, course management with a planned duration, public website, Paystack payments, enrollment, private video lessons (several videos per lesson, hosted on Mux, the only video provider for launch), assignments with grading, weekly practical projects with instructor review, an auto-marked final assessment, lesson images, external learning links, course cover images, and certificates that anyone can verify online. Live classes come later.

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

## Images, links and covers (file storage)

Course covers, lesson images and link thumbnails are stored in an S3-compatible bucket (Neon Object Storage, Ohio `us-east-2`). Without the `STORAGE_*` values the app still runs; image upload forms are replaced by a note, and course cards show a plain designed panel.

1. Create a bucket in your Neon project and a storage access key with read and write scope (Neon console, or the Neon CLI: `neon buckets create` and `neon credentials create --scope storage:read --scope storage:write`). The secret is shown once, so copy it straight into `.env`.
2. Get the S3 endpoint for your branch from the Neon console or API (the response has `s3_endpoint`, `region` and `force_path_style: true`).
3. Fill in `.env` (never commit it, never paste these values into chat):
   - `STORAGE_ENDPOINT`: the S3 endpoint URL
   - `STORAGE_REGION`: `us-east-2`
   - `STORAGE_BUCKET`: your bucket name
   - `STORAGE_ACCESS_KEY_ID` and `STORAGE_SECRET_ACCESS_KEY`
4. Restart `pnpm dev`.

How it works:

- Only JPG, PNG, GIF and WebP up to 5 MB (1 MB for link thumbnails) are accepted. The file's real type is checked, not just its name. SVG is refused.
- Files are saved under random names and served by the app at `/media/...`. Covers of published courses are public. Lesson images and thumbnails are only served to the course's staff and to students with active access (free preview lessons are public). The storage keys never reach the browser.
- A CDN can later sit in front of `/media/...` without code changes. Public covers already send long-lived cache headers.
- Admins set covers (course page in admin). Instructors assigned to a course add lesson images (alt text required, optional caption, position above, below, left or right) and external links on lessons and modules. Links are limited to http and https; YouTube links must be YouTube addresses.
- Deleting a lesson, module image, resource or cover also deletes its stored file.

## Mux video (the only video provider)

- Mux hosts every video: lessons now, and student project videos in a later phase. YouTube is only for supplementary links.
- Mux code lives in `src/modules/videos/providers/`. Lessons, projects and the player talk to the provider interface, so another provider could be added later without rebuilding them.
- **Webhook (recommended):** in Mux go to Settings > Webhooks, add `https://YOUR-DOMAIN/api/webhooks/mux`, and put its signing secret in `MUX_WEBHOOK_SECRET`. Then videos update as soon as Mux finishes processing. Without it, status updates when someone has the lesson screen open. Webhook calls are signature-checked, and repeats are ignored.
- **Student videos:** the database now supports a video owned by a student (the upload screens arrive with weekly projects). They are capped at 1080p, and any video longer than `MAX_STUDENT_VIDEO_SECONDS` (default 600) is rejected and deleted from Mux.
- **Usage:** Admin > Video usage shows what we have stored, counted from our own records. Mux is a paid service. Check your Mux dashboard (Billing and Usage) for what you actually owe and set a spending alert there.
- If Mux refuses an upload (billing, rate limit, bad keys) the screen says so in plain words.

## Weekly projects: video, rubric and tracking

- **Video presentation:** on a project, tick "Students must upload a video presentation". Students upload from their project page (Mux, one video per submission, replaced rather than stacked). They can only hand in once the video shows as ready. Videos longer than `MAX_STUDENT_VIDEO_SECONDS` (default 600) are rejected and deleted from Mux.
- **Submitting:** a student's work only reaches reviewers when they press Submit. Uploading a video alone does not. Each Submit counts as an attempt, and students can resubmit until a project is approved. Changing the video after submitting makes any review of the older version fail safely.
- **Rubric:** each course uses a default scoring rubric (Content knowledge 20, Structure and organisation 15, Practical application 25, Communication and delivery 20, Visual and technical quality 10, Time management 10) until its instructors save their own on the weekly projects page. Custom rubrics must add up to 100 points. Reviewers mark every line, and the total is saved as a percentage. Marks keep the wording they were given under, so later rubric edits don't change them.
- **Reviewers:** admins and the instructors assigned to the course watch the video and mark it on the weekly projects review page. Students can only see their own video and marks.
- **Tracker:** students see all their projects (status, due date, overdue, score, video, attempts) at `/student/courses/<course>/projects`.
- Approving still means choosing "Approve". The percentage is recorded for reference and does not decide the result by itself.

## Grand Project and defence

Each course can have one Grand Project. Staff set it up at **Teach, course, Grand Project**. Students hand in text, a link and a Mux video, and a reviewer approves it or asks for revisions.

A defence is a live meeting about the Grand Project. Staff schedule it with a meeting link (Google Meet, Zoom and so on) and pick one or more assessors. Times are typed and shown in Nigerian time (WAT). Each assessor marks five lines (understanding, technical depth, answers, communication, ownership), but only after the defence starts. Once every assessor has marked, the average decides: 60% or more passes. A student who fails can be given another defence.

Certificate rules, set per course in the admin course settings:
- **Require Grand Project** and **Require defence** are both off by default, so existing courses behave exactly as before.
- A requirement only applies to students who enrolled after the Grand Project was created. Earlier students are not blocked.
- A Grand Project cannot be required before it exists, and a defence needs the Grand Project requirement.

## Settings, video limits and retention

**Admin, Settings** lets an admin change:
- the longest weekly project video (default 10 minutes) and Grand Project video (default 20 minutes). New limits apply to new uploads.
- how long student videos are kept after the student's course access ends (default 12 months), and how many days before deletion admins are emailed (default 30).
- the default weekly project rubric: Idea Quality 20, Problem Understanding 15, Quality of Solution 25, Technical Implementation 20, Communication and Confidence 10, Creativity and Originality 10. A course's own rubric still overrides it.

**Retention.** A daily job (`/api/cron/retention`, set up in `vercel.json` for 03:00 UTC) emails every admin about videos due within the warning period (once per date), then deletes due videos from Mux and the database. Written work, feedback and marks stay. If Mux can't be reached the video is kept and retried the next day. Students with lifetime access are never deleted. Extending a student's access moves the date. On **Admin, Video usage** admins can press "Keep this video" (hold), "Delete now", and see recent deletions.

**Set up on Vercel:** add an environment variable `CRON_SECRET` (any random string of 16 or more characters). Vercel Cron sends it automatically. Leave `MAX_STUDENT_VIDEO_SECONDS` empty, or it overrides the admin limits.

## Live classes

Staff schedule live classes at **Teach, course, Projects, Live classes** (admins and the course's assigned instructors). Each class has a title, a time in Nigerian time (WAT), a length and a meeting link (Google Meet, Zoom and so on). Classes can be edited, cancelled or deleted.

Students with active access see classes at **Live classes and recordings** on their course page. The meeting link appears 15 minutes before the start and disappears when the class ends. After the class, staff upload the recording to Mux on the same page. Students can then watch it. Recordings are full quality with no student length limit, and are counted on **Admin, Video usage**.

## Before you launch

1. Mux: add the webhook (`https://YOUR-DOMAIN/api/webhooks/mux`) and set `MUX_WEBHOOK_SECRET`.
2. Vercel environment: `CRON_SECRET`, all Mux, Paystack, Resend and storage variables, and `BETTER_AUTH_URL` set to the live address.
3. Paystack: switch to live keys and set the live webhook URL.
4. Resend: verify your sending domain and set `EMAIL_FROM`.
5. Replace the certificate placeholder logo and signature.
6. The sign-up rate limit is kept in memory, so on Vercel it is per server instance. Move it to a database or Redis before heavy traffic.
7. Write a refund policy and terms page.

## Design system and navigation (UI update, part 1)

- Colours, type and spacing are tokens in `src/app/globals.css`. Reusable classes: `.btn`, `.panel`, `.badge`, `.progress`, `.table`, `.empty`, `.field`, `.prose-lesson`.
- `src/components/ui.tsx` has `Badge`, `StatusBadge`, `ProgressBar` and `EmptyState`.
- Every signed-in page uses `DashboardShell`: a sidebar on large screens and a menu button on phones. The links depend on the role (student, instructor, admin).
- `not-found.tsx` and `error.tsx` give friendly 404 and error pages.
- No database, payment, grading or certificate logic was changed.
