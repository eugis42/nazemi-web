# Product

Public website and CMS of NaZemi, built with Next.js and Payload. One app serves three sites: NaZemi, NaNebi and FlowMakers.

## For whom

- **Visitors** read pages, news, events, projects, workshops and publications, search, and send forms.
- **Editors** change content in the Czech admin without a developer: pages built from blocks, with live preview and help tours.
- **Admins and superadmins** manage accounts and site settings (roles in `src/access/roles.ts`).

## What matters

- Editors can do a change themselves. Reuse the fields and buttons they already know.
- Each site keeps its own menu, colours and domain (`src/lib/site-hosting.ts`).
- Content and accounts on the server are safe in a deploy. See `DEPLOYMENT.md`.
- Public addresses (URLs, slugs, `?site=`) stay stable.
- The brand is written "FlowMakers" in visible text.
- The server is small. The app is built on a Mac, never on the server.
