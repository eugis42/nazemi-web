#!/usr/bin/env bash
# Local test of deploy-standalone.sh and remote-swap.sh, with a fake pm2 and tiny node servers.
# Touches only a new temp folder. Exit 0 only if every case passes.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/nazemi-swaptest.XXXXXX")"
APP="$T/app"
LIVE_PORT=""
TRIAL_PORT=""
read -r LIVE_PORT TRIAL_PORT < <(node -e '
  const net = require("net")
  const a = net.createServer().listen(0, () => {
    const b = net.createServer().listen(0, () => {
      console.log(a.address().port, b.address().port); a.close(); b.close()
    })
  })')
export APP LIVE_PORT TRIAL_PORT PM2="$T/pm2" WAIT=3 NODE_BIN="$T/nobin"

stop_live() { [[ -f "$T/pid" ]] && kill "$(cat "$T/pid")" 2>/dev/null || true; }
trap stop_live EXIT

FAILS=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; FAILS=$((FAILS + 1)); }
expect() { # label command...
  local label="$1"
  shift
  if "$@"; then ok "$label"; else bad "$label"; fi
}

cat >"$T/server.js" <<'JS'
const fs = require('fs'), http = require('http')
const { version, mode } = require('./fake.json')
const port = process.env.PORT
const id = fs.readFileSync(__dirname + '/.next/BUILD_ID', 'utf8').trim()
http.createServer((req, res) => {
  const broken = mode === 'trialfail' || (mode === 'livefail' && port === process.env.LIVE_PORT)
  const path = req.url.split('?')[0]
  if (path === '/who') return res.end(version)
  if (path.startsWith('/_next/static/') && path !== `/_next/static/${id}/_buildManifest.js`) {
    res.statusCode = 404
  } else if (broken && !path.startsWith('/_next/static/')) {
    res.statusCode = 500
  }
  res.setHeader('content-type', path === '/_next/image' ? 'image/webp' : 'text/html')
  res.end('x')
}).listen(port, '127.0.0.1')
JS

cat >"$T/pm2" <<EOF2
#!/usr/bin/env bash
echo "\$*" >>"$T/pm2.log"
[[ "\$1" == restart || "\$1" == start ]] || exit 0
if [[ -f "$T/pid" ]]; then
  old="\$(cat "$T/pid")"
  kill "\$old" 2>/dev/null
  while kill -0 "\$old" 2>/dev/null; do sleep 0.1; done
fi
PORT=$LIVE_PORT nohup node "$APP/.next/standalone/server.js" >>"$T/live.log" 2>&1 </dev/null &
echo \$! >"$T/pid"
EOF2
chmod +x "$T/pm2"

make_app() { # dir version mode
  mkdir -p "$1/.next"
  cp "$T/server.js" "$1/server.js"
  echo "build-$2" >"$1/.next/BUILD_ID"
  echo "{\"version\":\"$2\",\"mode\":\"$3\"}" >"$1/fake.json"
}
make_release() { # version mode -> $T/rel-<version>/
  mkdir -p "$T/src-$1" "$T/rel-$1"
  make_app "$T/src-$1/standalone" "$1" "$2"
  tar -C "$T/src-$1" -czf "$T/rel-$1/pkg.tgz" standalone
  (cd "$T/rel-$1" && shasum -a 256 pkg.tgz >SHA256SUMS)
}
swap() { bash "$REPO/scripts/remote-swap.sh" "$@" >"$T/last.log" 2>&1; }
release() { swap release "$T/rel-$1/pkg.tgz" "$1"; }
live() { curl -s --noproxy '*' -m 5 "http://127.0.0.1:$LIVE_PORT/who" || true; }
restarts() { grep -c '^restart' "$T/pm2.log" 2>/dev/null || true; }
show() { sed 's/^/     | /' "$T/last.log"; }

# --- server side ---
mkdir -p "$APP/.next" "$APP/media"
echo 'FAKE=1' >"$APP/.env"
echo x >"$APP/media/photo.jpg"
make_app "$APP/.next/standalone" v1 ok
"$T/pm2" start

make_release v2 ok
if release v2; then ok "good release exits 0"; else bad "good release exits 0"; show; fi
expect "good release: new app is live" test "$(live)" = v2
expect "good release: previous app is kept" test -f "$APP/.next/standalone-old-build-v1/server.js"
expect "good release: media is linked" test -f "$APP/.next/standalone/media/photo.jpg"

make_release v3 trialfail
n="$(restarts)"
if release v3; then bad "failed trial exits non-zero"; else ok "failed trial exits non-zero"; fi
expect "failed trial: live app untouched" test "$(live)" = v2
expect "failed trial: never restarted" test "$(restarts)" = "$n"

make_release v4 livefail
if release v4; then bad "failed health exits non-zero"; else ok "failed health exits non-zero"; fi
expect "failed health: previous app is back and answers" test "$(live)" = v2
expect "failed health: failed app is kept" test -f "$APP/.next/standalone-failed-v4/server.js"

if swap back; then ok "back exits 0"; else bad "back exits 0"; show; fi
expect "back: the app before is live" test "$(live)" = v1
if swap back; then ok "second back exits 0"; else bad "second back exits 0"; show; fi
expect "second back: returns forward again" test "$(live)" = v2

make_release v5 ok
echo "0000000000000000000000000000000000000000000000000000000000000000  pkg.tgz" >"$T/rel-v5/SHA256SUMS"
before="$(ls "$APP/.next")"
n="$(restarts)"
if release v5; then bad "wrong checksum exits non-zero"; else ok "wrong checksum exits non-zero"; fi
expect "wrong checksum: no file changed" test "$(ls "$APP/.next")" = "$before"
expect "wrong checksum: live app untouched, not restarted" test "$(live) $(restarts)" = "v2 $n"
expect "no lock is left behind" test ! -e "$APP/.next/deploy.lock"

# --- Mac side: what deploy-standalone.sh refuses, packs and sends ---
M="$T/mac"
mkdir -p "$M/scripts" "$M/public" "$T/home"
cp "$REPO/scripts/deploy-standalone.sh" "$REPO/scripts/remote-swap.sh" "$M/scripts/"
echo .next >"$M/.gitignore"
echo icon >"$M/public/icon.txt"
git -C "$M" init -q
git -C "$M" add -A
git -C "$M" -c user.name=test -c user.email=test@example.invalid -c commit.gpgsign=false commit -qm test
pack() { (cd "$M" && HOME="$T/home" TMPDIR="$T" bash scripts/deploy-standalone.sh --dry-run) >"$T/last.log" 2>&1; }
refuses() { # label expected-message
  if ! pack && grep -q "$2" "$T/last.log"; then ok "$1"; else bad "$1"; show; fi
}
manifests() { # host hsts-header-name
  echo "{\"config\":{\"allowedDevOrigins\":[\"nazemi.localhost\",\"$1\"]}}" >"$M/.next/standalone/.next/required-server-files.json"
  echo "{\"headers\":[{\"headers\":[{\"key\":\"$2\"}]}]}" >"$M/.next/standalone/.next/routes-manifest.json"
}

refuses "refuses without a build" "missing .next/standalone/server.js"
S="$M/.next/standalone"
mkdir -p "$S/.next" "$S/media" "$S/node_modules/@img/sharp-darwin-arm64" "$S/node_modules/@img/sharp-libvips-darwin-arm64" \
  "$S/node_modules/@img/colour" "$M/.next/static/abc"
echo x >"$S/server.js"
echo abc >"$S/.next/BUILD_ID"
echo x >"$S/.env"
echo x >"$S/.env.production"
echo x >"$S/media/upload.jpg"
echo x >"$S/node_modules/@img/sharp-darwin-arm64/a"
echo x >"$S/node_modules/@img/sharp-libvips-darwin-arm64/a"
echo x >"$S/node_modules/@img/colour/a"
echo x >"$M/.next/static/abc/_buildManifest.js"

manifests novy.nazemi.cz Strict-Transport-Security
refuses "refuses a build for another host" "was not made with"
manifests nazemi.cz X-Frame-Options
refuses "refuses a build for http" "was not made with"
manifests nazemi.cz Strict-Transport-Security
touch "$M/dirty"
refuses "refuses a dirty git tree" "not clean"
mv "$M/dirty" "$T/dirty"

files() { find "$M/.next" -type f -exec shasum {} + | sort; }
before="$(files)"
if pack; then ok "dry run packs a good build"; else bad "dry run packs a good build"; show; fi
expect "dry run leaves .next as it was" test "$(files)" = "$before"
list="$(tar -tzf "$T"/nazemi-deploy.*/nazemi-*.tgz || true)"
has() { grep -qE "$1" <<<"$list"; }
hasnt() { ! has "$1"; }
expect "package has the app, static files and public" has '^standalone/server.js$'
expect "package has static files" has '^standalone/.next/static/abc/_buildManifest.js$'
expect "package has public files" has '^standalone/public/icon.txt$'
expect "package has other @img modules" has '@img/colour/a$'
expect "package has no env files" hasnt '/\.env'
expect "package has no media" hasnt '^standalone/media'
expect "package has no darwin sharp" hasnt 'darwin'
expect "package name is the commit" test -f "$T"/nazemi-deploy.*/nazemi-"$(git -C "$M" rev-parse --short HEAD)".tgz

# A full run of the Mac script, with stand-ins for ssh, scp and setsid (macOS has none).
mkdir -p "$T/bin" "$T/remote"
ln -s "$APP" "$T/remote/nazemi"
cat >"$T/bin/ssh" <<EOF2
#!/usr/bin/env bash
cd "$T/remote" && HOME="$T/remote" bash -c "\${!#}"
EOF2
cat >"$T/bin/scp" <<EOF2
#!/usr/bin/env bash
dest="\${!#}"
for f in "\$@"; do if [[ -f "\$f" ]]; then cp "\$f" "$T/remote/\${dest#*:}"; fi; done
EOF2
printf '#!/usr/bin/env bash\nexec "$@"\n' >"$T/bin/setsid"
chmod +x "$T/bin/ssh" "$T/bin/scp" "$T/bin/setsid"
cp "$T/server.js" "$S/server.js"
deploy() { # fake mode
  echo "{\"version\":\"mac-$1\",\"mode\":\"$1\"}" >"$S/fake.json"
  (cd "$M" && PATH="$T/bin:$PATH" HOME="$T/home" TMPDIR="$T" NOVY_SSH_KEY="$T/no-key" \
    bash scripts/deploy-standalone.sh) >"$T/last.log" 2>&1
}
if deploy ok; then ok "full run exits 0"; else bad "full run exits 0"; show; fi
expect "full run: the Mac build is live" test "$(live)" = mac-ok
if deploy livefail; then bad "full run reports a failed release"; else ok "full run reports a failed release"; fi
expect "full run: previous app is back" test "$(live)" = mac-ok

# The build check relies on these two lines of next.config.ts.
expect "next.config.ts still records the host" grep -q 'allowedDevOrigins: .*publicHost' "$REPO/next.config.ts"
expect "next.config.ts still sends HSTS only for https" grep -q "startsWith('https://')" "$REPO/next.config.ts"

echo
if ((FAILS)); then
  echo "$FAILS failed (files in $T)"
  exit 1
fi
echo "all passed (files in $T)"
