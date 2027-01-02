#!/usr/bin/env bash
# The mutation gate passes on the fixture and fails when its test is weak.
# Needs npm ci in fixtures/mutation.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT
cp -R "${ROOT}/fixtures/mutation" "${WORK}/m"
cd "${WORK}/m"

gate() {
	rm -rf reports
	COMMAND="npx --no-install stryker run" bash "${ROOT}/scripts/run-command.sh" mutation_command >"${WORK}/log" 2>&1 || return 2
	MUTATION_SCORE=70 MUTATION_TIMEOUT_MAX_PERCENT=10 node "${ROOT}/scripts/check-mutation-score.mjs" reports/mutation/mutation.json >>"${WORK}/log" 2>&1
}
expect() {
	local got=0
	gate || got=$?
	if [[ "${got}" != "$1" ]]; then
		echo "FAIL $2: want $1, got ${got}"
		tail -n 20 "${WORK}/log"
		exit 1
	fi
	echo "ok   $2"
}

expect 0 clean-mutation
sed -i '/clamp(0/d; /clamp(10/d' src/clamp.test.js
expect 1 weak-test
sed -i 's|src/clamp.js|src/none.js|' stryker.config.json
expect 1 nothing-to-mutate
