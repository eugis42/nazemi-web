#!/usr/bin/env bash
# Runs on the server. Swaps the live app for a prebuilt one and goes back by itself if a check fails.
# Deletes nothing. Never touches ~/nazemi/node_modules.
#
#   remote-swap.sh release <package.tgz> <short sha>   # SHA256SUMS must be beside the package
#   remote-swap.sh back                                # return to the previous app
set -euo pipefail
umask 022

APP="${APP:-$HOME/nazemi}"
X="$APP/.next"
LIVE="$X/standalone"
LIVE_PORT="${LIVE_PORT:-3000}"
TRIAL_PORT="${TRIAL_PORT:-3100}"
PM2="${PM2:-pm2}"
PM2_NAME="${PM2_NAME:-nazemi}"
WAIT="${WAIT:-60}" # seconds to wait for an app to start
NODE_BIN="${NODE_BIN:-$HOME/.nvm/versions/node/v22.23.2/bin}"
export PATH="$NODE_BIN:$PATH"

LOCKED=""
TRIAL_PID=""
SWAPPING=""
PREV=""
FAILED_TO=""

die() { echo "error: $*" >&2; exit 1; }

# status and content type of one request, always against this machine
get() { # port host path [curl args...]
  local port="$1" host="$2" path="$3"
  shift 3
  curl -s --noproxy '*' -m 30 -o /dev/null -w '%{http_code} %{content_type}' \
    -H "Host: $host" -H 'X-Forwarded-Proto: https' "$@" "http://127.0.0.1:$port$path" || true
}

build_id() { cat "$1/.next/BUILD_ID"; }
release_id() { cat "$1/RELEASE" 2>/dev/null || build_id "$1" 2>/dev/null || echo unknown; }

free_name() {
  local name="$1" n=2
  while [[ -e "$name" ]]; do
    name="$1-$n"
    n=$((n + 1))
  done
  echo "$name"
}

# One uploaded image must come out of the image optimizer (it needs the linux sharp).
check_image() { # port
  local files file res
  files="$(for ext in jpg jpeg png webp; do find "$APP/media/" -maxdepth 1 -type f -iname "*.$ext" | head -n 3; done)" || true
  if [[ -z "$files" ]]; then
    echo "  warn: no image in media/, image check skipped"
    return 0
  fi
  while IFS= read -r file; do
    res="$(get "$1" nazemi.cz /_next/image -G -H 'Accept: image/webp' \
      --data-urlencode "url=/api/media/file/$(basename "$file")" -d w=640 -d q=75)"
    echo "  image $(basename "$file") $res"
    case "$res" in "200 image/"*) return 0 ;; esac
  done <<<"$files"
  return 1
}

# The app on this port answers, is the expected build, and serves all three sites.
check_app() { # port build_id
  local port="$1" id="$2" url res i
  for ((i = 0; ; i++)); do
    res="$(get "$port" nazemi.cz "/_next/static/$id/_buildManifest.js")"
    case "$res" in 200*) break ;; esac
    if ((i >= WAIT)); then
      echo "  build $id does not answer on port $port ($res)"
      return 1
    fi
    sleep 1
  done
  for url in nazemi.cz/ flowmakers.nazemi.cz/ nanebi.nazemi.cz/ nazemi.cz/admin/login; do
    res="$(get "$port" "${url%%/*}" "/${url#*/}")"
    echo "  $url $res"
    case "$res" in 200*) ;; *) return 1 ;; esac
  done
  check_image "$port"
}

pm2_restart() {
  "$PM2" restart "$PM2_NAME" >/dev/null ||
    "$PM2" start "$APP/start-standalone.sh" --name "$PM2_NAME" >/dev/null
}

stop_trial() {
  [[ -n "$TRIAL_PID" ]] || return 0
  kill "$TRIAL_PID" 2>/dev/null || true
  wait "$TRIAL_PID" 2>/dev/null || true
  TRIAL_PID=""
}

return_to_previous() {
  if [[ -z "$PREV" ]]; then
    echo "!! there was no previous app to return to; check pm2 logs"
    return
  fi
  if [[ ! -d "$PREV" ]]; then
    echo "!! the live app was not moved"
    return
  fi
  echo "!! going back to the previous app"
  if [[ -d "$LIVE" ]]; then mv "$LIVE" "$FAILED_TO"; fi
  mv "$PREV" "$LIVE"
  pm2_restart
  if check_app "$LIVE_PORT" "$(build_id "$LIVE")"; then
    echo "previous app is back"
  else
    echo "!! previous app is back in place but fails the checks; look at pm2 logs $PM2_NAME"
  fi
}

on_exit() {
  local code=$?
  set +e
  trap '' HUP INT TERM
  stop_trial
  if [[ -n "$SWAPPING" ]]; then
    return_to_previous
    code=1
  fi
  if [[ -n "$LOCKED" ]]; then rmdir "$X/deploy.lock"; fi
  exit "$code"
}
trap on_exit EXIT
trap 'exit 1' HUP INT TERM

lock() {
  mkdir "$X/deploy.lock" 2>/dev/null ||
    die "another run holds $X/deploy.lock (if no run is active, remove that empty folder)"
  LOCKED=1
}

# Move <dir> into the live place. A failed app is moved to <failed_to>.
swap() { # dir failed_to
  local new="$1" id
  id="$(build_id "$new")"
  FAILED_TO="$2"
  PREV=""
  if [[ -d "$LIVE" ]]; then PREV="$(free_name "$X/standalone-old-$(release_id "$LIVE")")"; fi
  SWAPPING=1
  if [[ -n "$PREV" ]]; then mv "$LIVE" "$PREV"; fi
  mv "$new" "$LIVE"
  echo "swapped, restarting"
  pm2_restart || die "pm2 restart failed"
  check_app "$LIVE_PORT" "$id" || die "the new app failed the checks"
  SWAPPING=""
  if [[ -n "$PREV" ]]; then basename "$PREV" >"$X/standalone-previous"; fi
  "$PM2" save >/dev/null || echo "warn: pm2 save failed"
}

older_copies() {
  echo "Older copies (nothing was deleted; remove by hand when no longer needed):"
  find "$X" -maxdepth 1 -type d \( -name 'standalone-old-*' -o -name 'standalone-new-*' -o -name 'standalone-failed-*' \) -print
}

release() {
  local tgz="${1:?usage: $0 release <package.tgz> <sha>}" sha="${2:?missing sha}" dir new trial_log
  [[ -f "$tgz" ]] || die "no package $tgz"
  dir="$(cd "$(dirname "$tgz")" && pwd)"
  tgz="$dir/$(basename "$tgz")"
  [[ -d "$X" && -d "$APP/media" && -f "$APP/.env" ]] || die "$APP needs .next/, media/ and .env"
  lock

  echo "checksum:"
  if command -v sha256sum >/dev/null; then
    (cd "$dir" && sha256sum -c SHA256SUMS) || die "checksum does not match, nothing changed"
  else
    (cd "$dir" && shasum -a 256 -c SHA256SUMS) || die "checksum does not match, nothing changed"
  fi

  new="$(free_name "$X/standalone-new-$sha")"
  mkdir "$new"
  tar -C "$new" --strip-components=1 -xzf "$tgz"
  [[ -f "$new/server.js" && -f "$new/.next/BUILD_ID" ]] || die "package has no app, live app untouched"
  echo "$sha" >"$new/RELEASE"
  ln -s "$APP/media" "$new/media"

  [[ "$(get "$TRIAL_PORT" nazemi.cz /)" == 000* ]] || die "port $TRIAL_PORT is taken, live app untouched"
  echo "trial start on port $TRIAL_PORT:"
  trial_log="$dir/trial.log"
  (
    set +u
    set -a
    # shellcheck disable=SC1091
    . "$APP/.env"
    set +a
    hook=""
    [[ -f "$APP/scripts/normalize-forwarded-host.cjs" ]] && hook="-r $APP/scripts/normalize-forwarded-host.cjs "
    export HOSTNAME=127.0.0.1 PORT="$TRIAL_PORT" NODE_OPTIONS="${hook}--max-old-space-size=384"
    exec node "$new/server.js"
  ) >"$trial_log" 2>&1 &
  TRIAL_PID=$!
  if ! check_app "$TRIAL_PORT" "$(build_id "$new")" || ! kill -0 "$TRIAL_PID" 2>/dev/null; then
    tail -n 20 "$trial_log"
    die "trial failed, live app untouched"
  fi
  stop_trial

  # A fixed place for running "back" later.
  cp "$0" "$X/remote-swap.sh"
  swap "$new" "$(free_name "$X/standalone-failed-$sha")"
  older_copies
  echo "OK release $sha is live"
}

back() {
  local name
  [[ -f "$X/standalone-previous" ]] || die "no previous app recorded"
  name="$(cat "$X/standalone-previous")"
  [[ -n "$name" && -f "$X/$name/server.js" ]] || die "previous app $X/$name is missing"
  lock
  echo "returning to $name"
  swap "$X/$name" "$X/$name"
  older_copies
  echo "OK previous app is live"
}

case "${1:-}" in
  release) shift; release "$@" ;;
  back) back ;;
  *) die "usage: $0 release <package.tgz> <sha> | back" ;;
esac
