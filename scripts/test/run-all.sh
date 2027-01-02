#!/usr/bin/env bash
# The job gate-tests, for CI and for check-ci-local.sh (CI-008). Needs Node 24.
# The scripts keep 95% line and branch coverage (NODE-TEST-002), pass the format
# and lint checks, and each gate fails on an injected fault (CI-035).
set -euo pipefail
cd "$(dirname "$0")/../.."

node --test --experimental-test-coverage --test-coverage-include="scripts/*.mjs" \
	--test-coverage-lines=95 --test-coverage-branches=95 scripts/test/*.test.mjs
npm ci --prefix fixtures/quality
# The gate scripts meet the rules that they enforce (NODE-RUN-002, NODE-CPLX-001).
tools=fixtures/quality/node_modules/.bin
"${tools}/prettier" --check scripts eslint.config.mjs .prettierrc.json
"${tools}/eslint" --config eslint.config.mjs scripts eslint.config.mjs
for script in scripts/*.mjs scripts/browser/*.mjs; do node --check "${script}"; done
npm ci --prefix fixtures/mutation
npm ci --prefix fixtures/jsx
bash scripts/test/quality-faults.sh
bash scripts/test/mutation-faults.sh
bash scripts/test/jsx-coverage-faults.sh
bash scripts/test/pack-dist.test.sh
bash scripts/test/stack.test.sh
bash scripts/test/devops-ref-guard.test.sh
