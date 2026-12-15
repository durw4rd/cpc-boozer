# CLAUDE.md

Guidance for Claude Code in this repository.

## What this is

A mobile-first web app with one job: get a group aligned on one takeaway order from
Pie-Nong-Thai (Nassaukade 50A, Amsterdam). The restaurant only takes orders by phone, so the end
product of a round is a **summary** one person reads out, grouped by menu number. Always pick-up:
there is no delivery option. The caller pays by bank transfer; the app shows the restaurant's IBAN,
name and the amount, each with a Copy button.

No passwords: you tap your name (or type a new one) and a 400-day session cookie remembers you.
Anyone can pick any name; that is on purpose.

Flow per person: **01 In?** → **02 Pick food** → **03 Order overview**. Someone closes the order
(or the cut-off passes), one person claims the call, phones it in and marks it called.

## Commands

```bash
npm run dev          # dev server
npm run build        # production build (does not need DATABASE_URL)
npm run check        # tsc + eslint + vitest; run after every change
npm test             # vitest only
npm run db:push      # push schema to the DB in DATABASE_URL (reads .env.local, then .env)
npm run db:studio    # Drizzle Studio
npm run db:drop-legacy -- --yes  # one-off on a DB from the old app, before db:push
```

Local DB without Neon: `docker run -d --name cpc-boozer-pg -e POSTGRES_USER=dev -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=boozer -p 55432:5432 postgres:17-alpine`,
then `DATABASE_URL=postgresql://dev:devpass@localhost:55432/boozer` in `.env.local` and `npm run db:push`.

## Stack

Next.js 16 (App Router, **Cache Components on**), React 19, Tailwind CSS v4, Drizzle ORM, Neon
Postgres (HTTP driver; `pg` over TCP when `DATABASE_URL` is localhost), Vercel.

Next 16 differs from older versions. Read `node_modules/next/dist/docs/` before using an API you
are unsure of (see AGENTS.md). Things that already bit this codebase:
- Anything reading cookies or the DB must render inside `<Suspense>`.
- Call `await io()` (from `next/cache`) before `new Date()` in a Server Component. Do not read the
  clock in render code that runs before `io()`; compare times in SQL (`now()`) instead.
- Middleware is `src/proxy.ts`. It only does an optimistic "has a session cookie" redirect.
- Server Actions call `refresh()` (from `next/cache`) after mutating.

## Layout

```
src/menu/pie-nong-thai.ts   Menu as typed data (109 items, codes are the restaurant's numbers,
                            prices in cents). Transcribed from the menu images on
                            bestelthaiseten.nl. Edit together with the PRINTED fixture in the test.
src/lib/flow.ts             nextStep(): pure function deciding which screen a user sees
src/lib/totals.ts           per-person totals, order summary grouping
src/lib/payment.ts          IBAN formatting, amount for pasting into a banking app
src/lib/time.ts             Europe/Amsterdam cut-off parsing/validation (ORDER_TZ override for local tests)
src/lib/data.ts             DB reads: current round, round state, favourites
src/lib/auth.ts             session cookie (no passwords); requireUser() in every page and Server Action
src/lib/db/schema.ts        users, sessions, rounds, participants, order_lines, favourites
scripts/drop-legacy-tables.mjs  one-off: drops the old SvelteKit tables (dry run unless --yes)
src/app/actions.ts          all ordering Server Actions
src/app/(app)/page.tsx      the step router: one screen per nextStep() result
src/app/(app)/menu          picker: favourites on top, dishes folded until tapped, notes under picked rows; src/app/(app)/overview: by person
src/app/(auth)/login        pick your name or type a new one (case-insensitive match)
```

## Rules that matter

- **The server is the guard, not the UI.** Line edits and participation changes are single SQL
  statements guarded by `roundIsOpen()` (status `open` AND `cutoff_at > now()`), evaluated in
  Postgres. Prices come from the menu module, never the client.
- **One active round** is enforced by the partial unique index `rounds_one_active`.
- An `open` round past its cut-off is treated as `locked` (`effectiveStatus`). There is no cron.
- Every dish is shown as number, then English name + protein, then Thai name + Dutch word (from
  the menu). Keep all three wherever a dish appears, except the menu picker's folded rows: those show
  protein icons and the description (numbers only matter on the phone).
- Times are stored as `timestamptz` and always formatted in `Europe/Amsterdam`.
- Copy is terse. No instructional text ("tap a number to add it"); labels and buttons speak for
  themselves.

## Design system

Off-white paper `#f3f0e8`, ink `#111`, one accent chilli red `#e2261c`. Display font Anton
(uppercase, `display` utility), body Geist. No cards, images or emoji: 2px ink rules, stamps for
states. Proteins get a small single-colour line icon (`ProteinIcon` in ui.tsx). Anton has no `−`/`×`
glyphs, so step buttons and `<Times />` use the body font. Mobile-first at 375px; max width 480px. The primary action is always a full-width button
in the bottom `ActionBar` (safe-area padded). Do not put transforms or filters on ancestors of
`position: fixed` bars (the entrance animation is opacity-only for this reason). Inputs are ≥16px.
