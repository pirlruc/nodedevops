#!/usr/bin/env bash
# Tests of pack-dist.sh.
set -euo pipefail

PACK="$(cd "$(dirname "$0")/.." && pwd)/pack-dist.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT
cd "${WORK}"

sum() { bash "${PACK}" "$1" "${WORK}/$1.tar.gz" | cut -d' ' -f1; }
die() {
	echo "FAIL $1"
	exit 1
}

# Same content, other order, time, and mode.
mkdir -p a/x b/x
echo one >a/index.html && echo two >a/x/app.js
echo two >b/x/app.js && echo one >b/index.html
touch -d 2001-01-01 b/index.html
chmod 600 b/x/app.js
[[ "$(sum a)" == "$(sum b)" ]] || die "equal content gives different checksums"
echo three >b/x/app.js
[[ "$(sum a)" != "$(sum b)" ]] || die "a changed file gives the same checksum"
tar -tzf a.tar.gz | grep -x ./x/app.js >/dev/null || die "a file is missing"

mkdir -p empty/sub
if sum empty >/dev/null 2>&1; then die "an empty directory passes"; fi
if sum missing >/dev/null 2>&1; then die "a missing directory passes"; fi
echo "pack-dist tests ok"
