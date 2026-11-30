# Revert pre-deploy hardening

Branch: `pre-deploy-hardening` (from `main` + prior WIP).

## Soft revert (keep branch)

```bash
git revert --no-edit <hardening-commit-sha>
```

## Hard reset branch to pre-hardening tip

```bash
git checkout pre-deploy-hardening
git reset --hard <sha-before-hardening-commit>
```

## Font-only revert

```bash
mv public/fonts/InterVariable.ttf.pre-hardening-bak public/fonts/InterVariable.ttf
rm -f public/fonts/InterVariable.woff2 public/fonts/InterVariable-Italic.woff2
# restore styles.css @font-face + layout.tsx preload to .ttf
```

## Scope notes

- H3: no third-party iframe allowlist — only same-origin/`/api/media` blocked.
- P11 skipped (live-preview / NazemiForm split).
- `PAYLOAD_SECRET` must be ≥32 chars or boot throws.
- Preview uses `?token=` (HMAC); legacy `?secret=` only in development.
