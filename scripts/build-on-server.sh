#!/usr/bin/env bash
# Old emergency build on the server. Do not use it on nazemi.cz: a build there replaces .next,
# which holds the live app and the older copies. Build on the Mac: npm run deploy:production.
# Ceiling: Next+Payload still wants ~1–2 GiB; stop app + swap help. No magic.
set -euo pipefail
cd "$(dirname "$0")/.."

if command -v pm2 >/dev/null 2>&1; then
  echo "→ pm2 stop nazemi (free RAM for build)"
  pm2 stop nazemi || true
fi

export ALLOW_LOWMEM_BUILD=1
echo "→ ALLOW_LOWMEM_BUILD=1 npm run build (heap 1792 MB, cpus=1)"
npm run build

echo
echo "Done. Before start:"
echo "  ln -sfn \"\$(pwd)/media\" .next/standalone/media"
echo "  pm2 start nazemi   # or: ./start-standalone.sh"
echo "  pm2 save && sudo env PATH=\$PATH pm2 startup   # once, so reboot restores"
echo
echo "If this OOM'd: build on the Mac instead (see DEPLOYMENT.md)."
