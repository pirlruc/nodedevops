#!/bin/sh
# Local CI (CI-008). run-ops-local.sh runs the jobs of ci.yml on this machine, with
# the commondevops version that the workflow pins, and names each job that only
# GitHub can run. The gates that need Node 24 run in a container.
#
# Usage: sh scripts/check-ci-local.sh
set -eu
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
# Docker cannot mount /tmp on every host.
WORK="${XDG_CACHE_HOME:-${HOME}/.cache}/nodedevops-local"
mkdir -p "${WORK}"

echo "==> agent instructions"
uv run --no-project --python 3.13 --with pyyaml==6.0.3 python \
	.github/scaffold/scripts/render-agent-instructions.py --check --budget
echo "==> one commondevops pin (CI-034)"
if [ "$(grep -rhoE 'pirlruc/commondevops/[^@]+@[0-9a-f]{40}' .github/workflows | sed 's/.*@//' | sort -u | wc -l)" -ne 1 ]; then
	echo "error: the workflows pin more than one commondevops version" >&2
	exit 1
fi

echo "==> fallback floors equal the pinned profile (CI-022)"
node scripts/test/profile-drift.mjs

echo "==> script tests and injected faults (CI-035)"
docker run --rm -v "${ROOT}:/src:ro" -v nodedevops-npm:/root/.npm \
	node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f bash -c '
		set -euo pipefail
		mkdir /tmp/w && cd /src && cp -R .github/workflows /tmp/workflows && cp -R scripts fixtures examples eslint.config.mjs .prettierrc.json .prettierignore CHANGELOG.md README.md /tmp/w && cd /tmp/w && mkdir .github && mv /tmp/workflows .github/
		npm_config_loglevel=error bash scripts/test/run-all.sh'

# CI runs these weekly, and they take three minutes. Run them for a change.
set -- scripts/browser scripts/bombadil.sh scripts/e2e-stack.sh scripts/in-browser-image.sh \
	scripts/test/browser-faults.sh fixtures/web
if [ "${CHECK_BROWSER:-0}" = 1 ] || ! git diff --quiet origin/main -- "$@"; then
	echo "==> browser gates (CI-035)"
	npm ci --silent --prefix fixtures/web
	npm ci --silent --prefix scripts/browser
	TMPDIR="${WORK}" bash scripts/test/browser-faults.sh
else
	echo "==> browser gates: no change since origin/main. CHECK_BROWSER=1 runs them"
fi

# gate-tests, profile, and the gates of smoke ran above, and e2e has the browser gates.
sh scripts/run-ops-local.sh .github/workflows/ci.yml --skip smoke e2e gate-tests profile
