#!/usr/bin/env bash
# The coverage of a JSX module is right with jsx-coverage.mjs: a full run has no
# missed line, and a branch that did not run is still missed (NDO-JSXCOV-001,
# NODE-TEST-002). Needs npm ci in fixtures/jsx.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT
cp -R "${ROOT}/fixtures/jsx" "${WORK}/jsx"
cd "${WORK}/jsx"
# Where node-quality puts the hook. Coverage leaves node_modules out.
mkdir -p node_modules/.nodedevops
cp "${ROOT}/scripts/jsx-coverage.mjs" node_modules/.nodedevops/
failed=0

# The missed lines of src/Card.jsx, from the LCOV report. Extra arguments go to node.
missed() {
	local file="$1"
	shift
	rm -f lcov.info
	if ! node --enable-source-maps --import ./register.js "$@" --test --experimental-test-coverage \
		--test-reporter=lcov --test-reporter-destination=lcov.info "${file}" >"${WORK}/log" 2>&1; then
		cat "${WORK}/log"
		return 1
	fi
	awk -F'[:,]' '/^SF:/ { card = /src\/Card\.jsx$/ } card && /^DA:/ && $3 == 0 { printf "%s ", $2 }' lcov.info
}

# expect <name> <missed lines> <test file> [node argument]...
expect() {
	local name="$1" want="$2" got
	shift 2
	got="$(missed "$@")" || got="the run failed"
	if [[ "${got}" == "${want}" ]] && grep -q 'src/Card\.jsx' lcov.info; then
		echo "ok   ${name}"
	else
		echo "FAIL ${name}: want missed '${want}', got '${got}'"
		failed=1
	fi
}

HOOK=(--import ./node_modules/.nodedevops/jsx-coverage.mjs)
expect jsx-full "" test/full.test.js "${HOOK[@]}"
expect jsx-branch-not-run "8 9 " test/partial.test.js "${HOOK[@]}"
if grep -q 'jsx-coverage' lcov.info; then
	echo "FAIL the hook is in the report of the caller"
	failed=1
fi
# The defect is still there without the hook, so the fixture still proves the fix.
if [[ -n "$(missed test/full.test.js)" ]]; then
	echo "ok   jsx-defect-without-the-hook"
else
	echo "FAIL the fixture no longer shows the defect"
	failed=1
fi
exit "${failed}"
