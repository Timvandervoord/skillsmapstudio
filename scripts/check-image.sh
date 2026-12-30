#!/bin/sh
# Starts a Docker image of the app with every restriction, and checks what the server sends.
# Usage: scripts/check-image.sh <image>
set -eu

image=${1:?Usage: scripts/check-image.sh <image>}

fail() {
  echo "check-image: $*" >&2
  exit 1
}

container=$(docker run --detach --read-only --cap-drop ALL --security-opt no-new-privileges \
  --publish 127.0.0.1::8080 "$image")
trap 'docker rm --force "$container" >/dev/null' EXIT
site=http://$(docker port "$container" 8080/tcp)

attempt=0
until [ "$(docker inspect --format '{{.State.Health.Status}}' "$container")" = healthy ]; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 30 ] || fail 'the server does not become healthy'
  sleep 1
done

[ "$(docker exec "$container" id -u)" = 10001 ] || fail 'the server has another user than 10001'
docker exec "$container" cat /usr/share/licenses/skillsmapstudio/LICENSE | grep -q 'GNU AFFERO GENERAL PUBLIC LICENSE' ||
  fail 'the server cannot read the license'
if docker exec "$container" touch /tmp/file 2>/dev/null; then fail 'the file system is writable'; fi

# check <path> <status> <Cache-Control>
check() {
  headers=$(curl --silent --show-error --compressed --dump-header - --output /dev/null "$site$1" |
    tr -d '\r')
  echo "$headers" | grep -q "^HTTP/1.1 $2 " || fail "$1 does not give status $2"
  for line in "Cache-Control: $3" 'X-Content-Type-Options: nosniff' 'Referrer-Policy: no-referrer' \
    'Content-Security-Policy: ' 'Permissions-Policy: '; do
    [ "$(echo "$headers" | grep -ci "^${line%%:*}:")" = 1 ] || fail "$1 needs one ${line%%:*}"
    echo "$headers" | grep -q "^$line" || fail "$1 does not have $line"
  done
  if echo "$headers" | grep -qiE '^(Server|Strict-Transport-Security):'; then
    fail "$1 has a header that should not be there"
  fi
}

script=$(curl --silent --show-error "$site/" | grep -o 'assets/[^"]*\.js') || fail 'no script in /'
check / 200 no-cache
check /manual.nl.html 200 no-cache
check /manual.en.html 200 no-cache
check /favicon.svg 200 no-cache
check /licenses.txt 200 no-cache
check "/$script" 200 'public, max-age=31536000, immutable'
check /assets/missing.js 404 no-cache
check /missing 404 no-cache

echo "check-image: $image is good"
