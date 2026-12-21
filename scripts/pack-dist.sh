#!/usr/bin/env bash
# Pack a build directory so that equal content gives an equal checksum.
# Usage: pack-dist.sh <directory> <output.tar.gz>
set -euo pipefail

dist="$1"
out="$2"
if [[ -z "$(find "${dist}" -type f -print -quit 2>/dev/null)" ]]; then
	echo "::error::${dist} is missing or has no file" >&2
	exit 1
fi
# Names, times, owners, modes, and the gzip header do not reach the checksum.
LC_ALL=C tar --format=gnu --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner \
	--mode='u=rwX,go=rX' -C "${dist}" -cf - . | gzip -n -9 >"${out}"
(cd "$(dirname "${out}")" && sha256sum "$(basename "${out}")")
