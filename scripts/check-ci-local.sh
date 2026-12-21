#!/bin/sh
# Local CI parity for this repository (CI-008).
# A host tool runs only at the version that commondevops pins. The rest run in
# the ci-lint image. The policy checks come from commondevops at the ops-repo-ci
# pin, cached outside the repository, so a local run and CI use the same code.
set -eu

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "${ROOT}"

PIN="$(sed -n 's|.*/ops-repo-ci\.yml@\([0-9a-f]\{40\}\).*|\1|p' .github/workflows/ci.yml)"
if [ -z "${PIN}" ]; then
	echo "error: no ops-repo-ci pin in .github/workflows/ci.yml" >&2
	exit 1
fi
TOOLS="${XDG_CACHE_HOME:-${HOME}/.cache}/commondevops/${PIN}"

for need in docker git npm uv; do
	if ! command -v "${need}" >/dev/null 2>&1; then
		echo "error: ${need} is required. This script does not skip a check (CI-035)." >&2
		exit 1
	fi
done

if [ ! -f "${TOOLS}/.complete" ]; then
	echo "==> fetch commondevops ${PIN}"
	mkdir -p "${TOOLS}"
	git -C "${TOOLS}" init -q
	git -C "${TOOLS}" fetch -q --depth 1 https://github.com/pirlruc/commondevops.git "${PIN}"
	git -C "${TOOLS}" checkout -q FETCH_HEAD
	: >"${TOOLS}/.complete"
fi

# The image that ops-repo-ci uses by default at this pin.
IMAGE="$(sed -n 's/^ *default: \(ghcr\.io[^ ]*ci-lint@sha256:[0-9a-f]*\).*/\1/p' "${TOOLS}/.github/workflows/ops-repo-ci.yml")"

pinned_version() {
	sed -n "s/^$1_VERSION=.*:-\([0-9.]*\)}.*/\1/p" "${TOOLS}/scripts/install-common-tools.sh"
}
host_matches() {
	command -v "$1" >/dev/null 2>&1 || return 1
	case "$1" in
	actionlint) actionlint -version | head -n 1 | grep -x "$(pinned_version ACTIONLINT)" >/dev/null && host_matches shellcheck ;;
	shellcheck) shellcheck --version | grep -x "version: $(pinned_version SHELLCHECK)" >/dev/null ;;
	*) return 1 ;;
	esac
}
run_tool() {
	if host_matches "$1"; then
		echo "==> $1 (host)"
		"$@"
	else
		echo "==> $1 (docker)"
		docker run --rm -v "${ROOT}:/src:ro" -w /src "${IMAGE:?no ci-lint image at the pin}" "$@"
	fi
}

echo "==> submodule pins (SC-DEP-004)"
sh scripts/check-submodule-pins.sh

run_tool actionlint -color=false .github/workflows/*.yml
run_tool shellcheck -x scripts/*.sh scripts/test/*.sh

# shfmt is not in the image. CI installs it with the same script.
SHFMT_HOME="${TOOLS}/home"
if [ ! -x "${SHFMT_HOME}/.local/bin/shfmt" ]; then
	HOME="${SHFMT_HOME}" PATH=/usr/bin:/bin INSTALL_ONLY=shfmt bash "${TOOLS}/scripts/install-common-tools.sh"
fi
echo "==> shfmt"
"${SHFMT_HOME}/.local/bin/shfmt" --diff scripts/*.sh scripts/test/*.sh

run_tool zizmor --min-severity=low -c .github/config/zizmor.yml .github/workflows
run_tool gitleaks detect --no-git --source . --redact

echo "==> semgrep"
uv venv -q --python 3.13 --allow-existing "${TOOLS}/sast"
uv pip install -q --python "${TOOLS}/sast/bin/python" --no-deps --require-hashes -r "${TOOLS}/scripts/requirements.txt"
PATH="${TOOLS}/sast/bin:${PATH}" semgrep scan --metrics=off --config p/default --error --quiet .

uv venv -q --python 3.13 --allow-existing .venv
uv pip install -q --python .venv/bin/python --require-hashes -r "${TOOLS}/scripts/scaffold-requirements.txt"

echo "==> workflow policy (CI-025, CI-034, CI-058, CI-071)"
.venv/bin/python "${TOOLS}/scripts/check_concurrency_groups.py" .github/workflows
.venv/bin/python "${TOOLS}/scripts/check_workflow_permissions.py" .github/workflows
.venv/bin/python "${TOOLS}/scripts/check_workflow_jobs.py" .github/workflows

echo "==> scanner ignore horizon (DOCKER-SEC-001)"
.venv/bin/python "${TOOLS}/scripts/check_ignore_horizon.py" .

echo "==> suppression diff (CI-067)"
BASE_REF="${CI_BASE_REF:-origin/main}"
if ! git rev-parse --verify --quiet "${BASE_REF}^{commit}" >/dev/null; then
	echo "error: ${BASE_REF} is missing. Run git fetch, or set CI_BASE_REF." >&2
	exit 1
fi
.venv/bin/python scripts/check_suppressions.py --base "${BASE_REF}"

echo "==> markdown (DOC-LINT-001, DOC-LINT-003)"
.venv/bin/python "${TOOLS}/scripts/lint-doc-links.py" --root .
if [ ! -f "${TOOLS}/.markdownlint" ]; then
	npm ci --silent --ignore-scripts --prefix "${TOOLS}/scripts/markdownlint"
	: >"${TOOLS}/.markdownlint"
fi
"${TOOLS}/scripts/markdownlint/node_modules/.bin/markdownlint-cli2" \
	"**/*.md" "#**/node_modules" "#**/.github/scaffold" "#.venv" >/dev/null

echo "==> issues manifest and guardrail packs"
.venv/bin/python "${TOOLS}/scripts/issues-sync.py" --yaml docs/issues.yml --validate-only
.venv/bin/python "${TOOLS}/scripts/check-guardrails-packs.py"

echo "==> agent instructions"
.venv/bin/python .github/scaffold/scripts/render-agent-instructions.py --check --budget

echo "==> script tests and injected faults (CI-035)"
docker run --rm -v "${ROOT}:/src:ro" -v nodedevops-npm:/root/.npm \
	node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f bash -c '
		set -euo pipefail
		cp -R /src/scripts /src/fixtures /tmp && cd /tmp
		node --test scripts/test/*.test.mjs
		npm ci --silent --prefix fixtures/quality
		npm ci --silent --prefix fixtures/mutation
		bash scripts/test/quality-faults.sh
		bash scripts/test/mutation-faults.sh
		bash scripts/test/pack-dist.test.sh'

# CI runs these weekly, and they take three minutes. Run them for a change.
set -- scripts/browser scripts/bombadil.sh scripts/e2e-stack.sh scripts/in-browser-image.sh \
	scripts/test/browser-faults.sh fixtures/web
if [ "${CHECK_BROWSER:-0}" = 1 ] || ! git diff --quiet "${BASE_REF}" -- "$@"; then
	echo "==> browser gates (CI-035)"
	npm ci --silent --prefix fixtures/web
	npm ci --silent --prefix scripts/browser
	# Docker cannot mount /tmp on every host.
	mkdir -p "${TOOLS}/tmp"
	TMPDIR="${TOOLS}/tmp" bash scripts/test/browser-faults.sh
else
	echo "==> browser gates: no change since ${BASE_REF}. CHECK_BROWSER=1 runs them"
fi

echo "Local CI parity finished."
