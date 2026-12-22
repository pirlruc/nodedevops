#!/usr/bin/env bash
# Inject one fault at a time into the quality fixture. Each gate must pass on
# the clean fixture and fail on its fault. Needs npm ci in fixtures/quality.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
GATES="${ROOT}/scripts"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT
export STATEMENTS=95 BRANCHES=95 GATES
failed=0

FORMAT='npm run format'
LINT='npm run lint'
TYPES='npm run typecheck'
STRICT="node ${GATES}/check-strict-tsc.mjs tsconfig.json"
KNIP='npx --no-install knip'
TESTS="npm run test:coverage && node ${GATES}/check-coverage.mjs coverage/lcov.info"
COMPLEXITY="node ${GATES}/check-complexity.mjs 8"

# Print a function with <n> if statements: its complexity is n + 1.
branches() {
	local n="$1" i
	printf 'export function branchy(v: number): number {\n  let r = 0;\n'
	for ((i = 0; i < n; i++)); do printf '  if (v === %d) {\n    r += %d;\n  }\n' "${i}" "${i}"; done
	printf '  return r;\n}\n'
}
branches 7 >"${WORK}/complexity-8.ts"
branches 8 >"${WORK}/complexity-9.ts"

# expect pass|fail <name> <gate> [fault command run inside the copy]
expect() {
	local want="$1" name="$2" gate="$3" fault="${4:-:}" got=pass
	local dir="${WORK}/${name}"
	cp -R "${ROOT}/fixtures/quality" "${dir}"
	rm -rf "${dir}/coverage"
	(cd "${dir}" && eval "${fault}")
	(cd "${dir}" && COMMAND="${gate}" bash "${GATES}/run-command.sh" gate) >"${dir}.log" 2>&1 || got=fail
	if [[ "${got}" == "${want}" ]]; then
		echo "ok   ${name}"
	else
		echo "FAIL ${name}: want ${want}, got ${got}"
		tail -n 20 "${dir}.log"
		failed=1
	fi
	rm -rf "${dir}"
}

expect pass clean-format "${FORMAT}"
expect pass clean-lint "${LINT}"
expect pass clean-types "${TYPES}"
expect pass clean-strict "${STRICT}"
expect pass clean-knip "${KNIP}"
expect pass clean-tests "${TESTS}"
expect pass clean-complexity "${COMPLEXITY}"
expect pass complexity-at-limit "${COMPLEXITY}" "cat ${WORK}/complexity-8.ts >>src/grade.ts"
expect fail format "${FORMAT}" "echo 'export const   spaced = 1;' >>src/grade.ts"
expect fail lint "${LINT}" "echo 'export const loose: any = 1;' >>src/grade.ts"
expect fail types "${TYPES}" "echo 'export const wrong: number = \"1\";' >>src/grade.ts"
expect fail strict-off "${STRICT}" "sed -i 's/\"strict\": true/\"strict\": false/' tsconfig.json"
expect fail strict-part-off "${STRICT}" "sed -i 's/\"strict\": true/\"strict\": true, \"strictNullChecks\": false/' tsconfig.json"
expect fail unused-export "${KNIP}" "echo 'export const unused = 1;' >>src/grade.ts"
expect fail broken-test "${TESTS}" "sed -i 's/grade(49), \"low\"/grade(49), \"high\"/' src/grade.test.ts"
expect fail low-coverage "${TESTS}" "sed -i '/grade(49)/d' src/grade.test.ts; printf 'export function idle(v: number): number {\n  if (v) {\n    return 1;\n  }\n  return 2;\n}\n' >>src/grade.ts"
expect fail complexity "${COMPLEXITY}" "cat ${WORK}/complexity-9.ts >>src/grade.ts"
# The caller's config and inline comments cannot raise the limit (NODE-CPLX-001).
expect fail complexity-config-raised "${COMPLEXITY}" "sed -i 's/complexity: \[\"error\", 8\]/complexity: [\"error\", 20]/' eslint.config.js; grep -q '\"error\", 20' eslint.config.js; cat ${WORK}/complexity-9.ts >>src/grade.ts"
expect fail complexity-config-off "${COMPLEXITY}" "sed -i 's/complexity: \[\"error\", 8\]/complexity: \"off\"/' eslint.config.js; grep -q 'complexity: \"off\"' eslint.config.js; cat ${WORK}/complexity-9.ts >>src/grade.ts"
expect fail complexity-inline "${COMPLEXITY}" "sed -i '1i /* eslint complexity: [\"error\", 20] */' src/grade.ts"
expect fail complexity-no-eslint "${COMPLEXITY}" "rm -rf node_modules/eslint"
expect fail no-report "node ${GATES}/check-coverage.mjs coverage/lcov.info"
exit "${failed}"
