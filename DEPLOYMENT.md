# Deployment

`nazemi.cz`, `flowmakers.nazemi.cz` and `nanebi.nazemi.cz` are one app on one server. There is no staging server. **CMS content and uploads are not in git**, they live on the server.

## The server

- App folder `~/nazemi`, pm2 process `nazemi`, port 3000 on `127.0.0.1`, started by `start-standalone.sh`.
- Postgres 16 runs on the host, not in Docker. There is no Docker access. The login is in the server's `.env` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`). Never pass `DATABASE_URL` as a command argument: other users of the host can see it.
- Node: `~/.nvm/versions/node/v22.23.2/bin`.
- 4 GiB RAM, no swap. **Never build on the server.**
- **Never run `git pull` or `npm ci` in `~/nazemi`.** The running app loads the Linux `sharp` from `~/nazemi/node_modules`, and a Mac build does not ship it. Without it every page is HTTP 500.
- Check pages from inside the server, against `127.0.0.1:3000` with a `Host` header. Many quick requests from outside get your address blocked.

## Release (from the Mac)

Commit first, then:

```bash
NEXT_PUBLIC_SERVER_URL=https://nazemi.cz npm run build   # or build:fast
npm run deploy:production -- --dry-run                   # optional: pack only, connects nowhere
npm run deploy:production
```

The script refuses a git tree with changes and a build made for another address. It names the package by the commit, but it cannot tell whether the build is older than that commit, so always build right before. SSH login: `NOVY_SSH_KEY` (path to a key file) or the other `NOVY_SSH_*` variables, see the head of `scripts/deploy-standalone.sh`.

On the server, `scripts/remote-swap.sh` checks the package, unpacks it beside the live app and starts it on port 3100 for a trial. Only when the trial passes does it swap the app, restart pm2 and check all three hosts. If a check fails after the swap, it puts the previous app back by itself. It runs detached, so a lost connection does not stop it. Its output is in `~/nazemi-releases/<release>/swap.log`.

A change of dependencies that needs another `sharp` version fails the image check in the trial. Plan that as a separate, manual step.

`npm run test:deploy` tests both scripts locally.

## Way back

On the server:

```bash
bash ~/nazemi/.next/remote-swap.sh back
```

This returns to the app that was live before. A second `back` goes forward again. It changes the app only, not the database.

Old apps stay in `~/nazemi/.next/standalone-old-*` (and `-new-*`, `-failed-*` after a failed run). Nothing is deleted automatically. The script lists them; remove by hand those you no longer need.

## Schema or content change

Keep this order.

1. **Back up** the database with `pg_dump` on the server, and check that the file can be listed:
   ```bash
   cd ~/nazemi && umask 077
   set -a; . ./.env; set +a
   export PGHOST=127.0.0.1 PGUSER="$POSTGRES_USER" PGPASSWORD="$POSTGRES_PASSWORD" PGDATABASE="$POSTGRES_DB"
   pg_dump --format=custom --no-owner --no-acl --exclude-table-data='public.users*' --exclude-table-data='public.form_submissions*' --exclude-table-data='public.payload_preferences*' --exclude-table-data='public.payload_locked*' --file="$HOME/before-release.dump"
   pg_restore --list "$HOME/before-release.dump" | head
   ```
   Set `PGPORT` to the port in the server's `DATABASE_URL` if it is not the default. If `pg_dump` or `psql` is not found, use the client tools installed for the deploy user. This dump leaves out users, form submissions and personal settings. If a new table holds personal data, leave it out too before you copy the dump to the Mac. Also make a full dump, which is the real backup. It stays on the server only.
2. **Rehearse** on a local copy restored from that dump, without users. Prepare and test there the SQL for the next steps: the schema part and the content part.
3. **Schema**: run additive SQL (new tables and columns only) in one transaction, so the old app keeps working. `psql -v ON_ERROR_STOP=1 --single-transaction -f schema.sql`
4. **App**: release as above.
5. **Content**: run the content SQL in one transaction. Guard each change by the old value (`UPDATE ... WHERE column = 'old value'`), and have a tested undo script ready.
6. **Check** the three sites and the admin. A second run of the content SQL changes nothing.

`npm run db:push` and the `scripts/*.ts` migrations are for local databases. Do not run them in `~/nazemi`. Never drop or rename a column while an older app may still be needed for `back`.

## What stays on the server (not in git)

| Path / data | Purpose |
|-------------|---------|
| `media/` | Payload Media uploads |
| Postgres database | All CMS content (pages, news, users, sites, ...) |
| `.env` | Secrets |

## Users are sacred

**Never** copy local database users to the server. Local seed accounts must not replace real editors.

- Keep `users` and `users_sessions` as they are on the server, and leave them out of content dumps.
- Never `DROP SCHEMA public CASCADE` or restore a full dump over the server to update content.
- Locally, `npm run db:dump-content` and `npm run db:restore-content -- file.dump` leave users out. Do not run them on the server as they are: they pass `DATABASE_URL` as an argument.
- SMTP settings (`SMTP_*` in `.env`) do not depend on the database. Leave them alone.

## Roles migration (superadmin / admin / editor)

Done in production. An older local database needs it once: `npm run db:push`, then `npx tsx scripts/migrate-roles-superadmin.ts` (every existing `admin` → `superadmin`). People are downgraded to Admin by hand in Administrace → Uživatelé (superadmins manage admins + superadmins; admins manage editors only; nobody sets another user's password — use "Zapomenuté heslo"; the last superadmin cannot be demoted/deleted).

## New server

1. Install Node 22, pm2 and Postgres 16. Clone the repository to `~/nazemi` and run `npm ci` there once, before any app runs. This provides the Linux `sharp`.
2. `cp .env.example .env` and fill it in (never commit it): `DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `PAYLOAD_SECRET`, `PREVIEW_SECRET`, `NEXT_PUBLIC_SERVER_URL`, SMTP variables.
3. Create the database and its schema (`npm run db:push`, only while the database is empty). Create `media/` and `.next/`.
4. `start-standalone.sh` (in the repository) starts the app with `.env` and the `media/` link. Set `HOSTNAME=127.0.0.1` in `.env` so it listens locally only.
5. Release from the Mac, then `pm2 save` and run the line that `pm2 startup` prints, so the app comes back after a reboot.
6. First admin: `npx tsx scripts/set-prod-admin.ts` with `PROD_ADMIN_*` in `.env`.
7. Put a reverse proxy with TLS in front of port 3000. Email goes through the Gmail SMTP relay: allow the server's outbound address in Google Workspace.

## Sub-site hosting (DNS / TLS / proxy)

Same Node app as main; reverse proxy must accept the Host and terminate TLS. CMS field **Způsob zveřejnění** (`hostingMode`). Mode `parameter` (`?site=`) needs **nothing** extra.

### Mode `subdomain` — `{label}.nazemi.cz`

- **DNS:** `{label}.nazemi.cz` → app server (or wildcard `*.nazemi.cz`).
- **TLS:** certificate valid for that host (or `*.nazemi.cz`).
- **Proxy:** vhost/alias for `{label}.nazemi.cz` → same upstream as `nazemi.cz`.

### Mode `domain` — `{customDomain}`

- **DNS:** `{customDomain}` (and `www` if used) → app server.
- **TLS:** certificate valid for that hostname(s).
- **Proxy:** vhost for `{customDomain}` → same upstream as `nazemi.cz`.

Flip CMS `hostingMode` only after the three above work for that host. App then 308-redirects `?site=` / wrong host to the canonical origin.

## Local development

```bash
cp .env.example .env
docker compose up -d postgres   # or host Postgres on 5432
npm run db:push
npm run dev   # portless → http://nazemi.localhost (:4100)
```

Needs global `portless` (`npm i -g portless`). Set `NEXT_PUBLIC_SERVER_URL=http://nazemi.localhost`. Skip with `PORTLESS=0 npm run dev:app` if needed.

Default seed admin (local): `admin@nazemi.local` / `payload-demo-password` after `npm run seed`.
