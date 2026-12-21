#!/usr/bin/env bash
# Explore a page with Bombadil and check the properties of a specification.
# Runs in the Playwright image. Bombadil comes from the lockfile of the caller.
# Env: BASE_URL, SPEC, TIME_LIMIT, TRACE (output file, optional)
set -euo pipefail

if [[ ! -f "${SPEC:-}" ]]; then
	echo "::error::the specification '${SPEC:-}' does not exist" >&2
	exit 1
fi
CHROME="$(find /ms-playwright -path '*/chromium-*/chrome' -type f | head -n 1)"
export CHROME
args=()
if [[ -n "${TRACE:-}" ]]; then
	args+=(--output-path "${TRACE}")
fi
npx --no-install bombadil browser test --headless --no-sandbox --exit-on-violation \
	--time-limit "${TIME_LIMIT}" "${args[@]}" "${BASE_URL}" "${SPEC}"
echo "no violation of ${SPEC} in ${TIME_LIMIT}"
