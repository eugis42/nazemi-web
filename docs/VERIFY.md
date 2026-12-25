# How to verify

Address in development: http://nazemi.localhost, port 4100. The port is fixed, so only one copy runs at a time. Use `npm run dev:app` to start without portless.

Needs a local Postgres and `.env`.

## Commands

- `npx tsc --noEmit` exits with 0.
- `npm run lint` reports 0 errors. Warnings are known.
- `npm run test:int` passes. It reads the local database.
- `npm run build:fast` finishes. Run it on a Mac only, never on the VPS.

## Pages

Each must load with styles: `/`, `/aktuality`, `/kalendar`, `/publikace`, `/admin`, `/?site=nanebi`, `/?site=flowmakers`.
