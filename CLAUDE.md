# NaZemi web

Next.js 16 + Payload 3 (Postgres), Czech admin, Tailwind 4. Multi-site: NaZemi / NaNebi / FlowMakers served by one app (`?site=`, subdomain, or custom domain — `src/lib/site-hosting.ts`).

Package manager: **npm** (`package-lock.json`). Don't add other lockfiles.

## Commands
- `npm run dev` → http://nazemi.localhost (portless, app :4100). `npm run dev:app` without portless.
- `npm run test:int` (vitest) · `npm run test:e2e` (Playwright, :4100) · `npm run lint` · `npx tsc --noEmit`
- `npm run db:push` · `npm run generate:types` · `npm run generate:importmap` (after adding admin components)

## Layout
- `src/collections/` collections · `src/blocks/` layout blocks · `src/features/` custom Lexical features
- `src/components/admin` + `src/admin/` admin UI, help tours · `src/components/frontend` site UI
- `src/app/(frontend)` public routes · `src/lib/` shared logic (most unit-tested in `tests/int/`)
- `scripts/` one-off migrations/backfills/seeds (`npx tsx scripts/<file>.ts`)

## Hard rules
- **Schema change** (collections/fields/blocks/enums/versions) → run `npm run db:push` locally immediately, plus `npm run generate:types` if shapes changed. Mention it in the reply. Skipping = "column does not exist" on live + `_v` tables.
- **Deploy** = build on Mac, commit, then `npm run deploy:production` (changes the live site; only when the user asks). Never run a full `next build` on the VPS (4 GiB, OOMed). See DEPLOYMENT.md.
- **Never** overwrite prod `users` / `users_sessions`. Content moves via `npm run db:dump-content` / `db:restore-content` only.
- `media/` (uploads) and `.env` are not in git.
