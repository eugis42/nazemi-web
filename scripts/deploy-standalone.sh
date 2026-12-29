#!/usr/bin/env bash
# Deploy a build made on this Mac to nazemi.cz. Never runs next build, npm ci or git pull on the server.
#
# Usage:
#   NEXT_PUBLIC_SERVER_URL=https://nazemi.cz npm run build   # or build:fast
#   npm run deploy:production                                # add -- --dry-run to only pack
#
# Env (optional, also read from ~/.config/nazemi/novy-ssh.env):
#   NOVY_SSH_HOST, NOVY_SSH_USER, NOVY_SSH_PORT, NOVY_SSH_KEY (key file),
#   NOVY_SSH_PASS or NOVY_SSH_PASSWORD (needs sshpass), NOVY_APP_DIR
set -euo pipefail
cd "$(dirname "$0")/.."

die() { echo "error: $*" >&2; exit 1; }

DRY=""
case "${1:-}" in
  --dry-run) DRY=1 ;;
  "") ;;
  *) die "usage: $0 [--dry-run]" ;;
esac

# Not needed for a dry run or a login by key from the environment.
if [[ -z "$DRY" && -z "${NOVY_SSH_KEY:-}" && -f "${HOME}/.config/nazemi/novy-ssh.env" ]]; then
  # shellcheck disable=SC1091
  set -a && . "${HOME}/.config/nazemi/novy-ssh.env" && set +a
fi

HOST="${NOVY_SSH_HOST:-vps.nazemi.cz}"
SSH_USER="${NOVY_SSH_USER:-nazemi-novy}"
PORT="${NOVY_SSH_PORT:-22}"
KEY="${NOVY_SSH_KEY:-}"
PASS="${NOVY_SSH_PASS:-${NOVY_SSH_PASSWORD:-}}"
PASS="${PASS%\'}"
PASS="${PASS#\'}"
PASS="${PASS%\"}"
PASS="${PASS#\"}"
APP_DIR="${NOVY_APP_DIR:-nazemi}"
[[ "$APP_DIR" =~ ^[A-Za-z0-9._/-]+$ ]] || die "NOVY_APP_DIR has unexpected characters"

# --- refuse what must not ship ---
[[ -z "$(git status --porcelain)" ]] || die "git tree is not clean; commit first, then build"
SHA="$(git rev-parse --short HEAD)"
S=.next/standalone
[[ -f $S/server.js ]] || die "missing $S/server.js; build first"
# The build output records the address it was built with: the host in the server config,
# and the HSTS header only for https (both set in next.config.ts).
node -e '
  const read = (f) => JSON.parse(require("fs").readFileSync(".next/standalone/.next/" + f, "utf8"))
  const host = (read("required-server-files.json").config.allowedDevOrigins || []).includes("nazemi.cz")
  const https = read("routes-manifest.json").headers.some((r) =>
    r.headers.some((h) => h.key === "Strict-Transport-Security"))
  process.exit(host && https ? 0 : 1)
' || die "this build was not made with NEXT_PUBLIC_SERVER_URL=https://nazemi.cz; build again"
BUILD_ID="$(cat $S/.next/BUILD_ID)"
[[ -d .next/static/$BUILD_ID ]] || die ".next/static does not belong to the standalone build; build again"

# --- pack a copy; .next stays as it is ---
TMP="$(mktemp -d "${TMPDIR:-/tmp}/nazemi-deploy.XXXXXX")"
STAGE="$TMP/stage"
mkdir "$STAGE"
tar -C .next -cf - \
  --exclude='.env' --exclude='.env.*' \
  --exclude='standalone/media' \
  --exclude='standalone/public' \
  --exclude='standalone/.next/static' \
  --exclude='standalone/node_modules/@img/sharp-darwin-*' \
  --exclude='standalone/node_modules/@img/sharp-libvips-darwin-*' \
  standalone | tar -C "$STAGE" -xf -
cp -R .next/static "$STAGE/standalone/.next/static"
cp -R public "$STAGE/standalone/public"

NAME="nazemi-$SHA.tgz"
COPYFILE_DISABLE=1 tar --no-xattrs --exclude='.DS_Store' --exclude='.env' --exclude='.env.*' \
  -C "$STAGE" -czf "$TMP/$NAME" standalone
(cd "$TMP" && shasum -a 256 "$NAME" >SHA256SUMS)
cp scripts/remote-swap.sh "$TMP/remote-swap.sh"
echo "package: $TMP/$NAME ($(du -h "$TMP/$NAME" | cut -f1 | tr -d ' '), commit $SHA, build $BUILD_ID)"

# --- send and run ---
REMOTE_DIR="nazemi-releases/$SHA-$(date -u +%Y%m%dT%H%M%SZ)"
# The swap runs detached, so a dropped connection cannot stop it halfway.
RUN="cd $REMOTE_DIR || exit 1
APP=\"\$HOME/$APP_DIR\" setsid nohup bash -c 'bash remote-swap.sh release $NAME $SHA; echo \$? >result' >swap.log 2>&1 </dev/null &
tail -n +1 -f swap.log & T=\$!
while [ ! -s result ]; do sleep 2; done
sleep 1; kill \$T
exit \"\$(cat result)\""
((${#RUN} < 4000)) || die "ssh command is too long"

if [[ -n "$DRY" ]]; then
  echo "dry run, nothing is sent. A real run would:"
  echo "  1. ssh $SSH_USER@$HOST: mkdir -p $REMOTE_DIR"
  echo "  2. scp $NAME SHA256SUMS remote-swap.sh into it"
  echo "  3. start remote-swap.sh detached and follow $REMOTE_DIR/swap.log:"
  echo "     checksum, unpack beside the live app, trial on port 3100,"
  echo "     swap, pm2 restart, health check, automatic return on failure"
  exit 0
fi

OPTS=(-o StrictHostKeyChecking=accept-new)
AUTH=()
if [[ -n "$KEY" ]]; then
  OPTS+=(-i "$KEY" -o IdentitiesOnly=yes)
elif [[ -n "$PASS" ]] && command -v sshpass >/dev/null 2>&1; then
  export SSHPASS="$PASS"
  AUTH=(sshpass -e)
  OPTS+=(-o PreferredAuthentications=password -o PubkeyAuthentication=no)
fi
ssh_cmd() { ${AUTH[@]+"${AUTH[@]}"} ssh "${OPTS[@]}" -p "$PORT" "$SSH_USER@$HOST" "$@"; }

ssh_cmd "mkdir -p $REMOTE_DIR"
${AUTH[@]+"${AUTH[@]}"} scp "${OPTS[@]}" -P "$PORT" \
  "$TMP/$NAME" "$TMP/SHA256SUMS" "$TMP/remote-swap.sh" "$SSH_USER@$HOST:$REMOTE_DIR/"
if ! ssh_cmd "$RUN"; then
  die "not confirmed. Read $REMOTE_DIR/swap.log on the server; a dropped connection does not stop the swap"
fi
echo "Done: $SHA is live."
