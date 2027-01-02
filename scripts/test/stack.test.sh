#!/usr/bin/env bash
# Tests of e2e-stack.sh and in-browser-image.sh with a docker stub: every entry of
# a list reaches docker, also from a list on several lines (NDO-COMPLETE-001).
set -euo pipefail

GATES="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT
printf '#!/bin/sh\necho "$*" >>"%s/calls"\n' "${WORK}" >"${WORK}/docker"
chmod +x "${WORK}/docker"
export PATH="${WORK}:${PATH}" COMPOSE_PROJECT_NAME=test GATES WORKSPACE="${WORK}"
failed=0

# expect <text in the docker call or the output> <command>...
expect() {
	local text="$1" out
	shift
	: >"${WORK}/calls"
	out="$("$@" 2>&1)" || true
	if ! grep -qF -- "${text}" "${WORK}/calls" <<<"${out}" && ! grep -qF -- "${text}" <<<"${out}"; then
		echo "FAIL want '${text}' from $*"
		cat "${WORK}/calls"
		failed=1
	fi
}

COMPOSE_FILES=$'a.yaml\nb.yaml\n' expect "compose -f a.yaml -f b.yaml up" bash "${GATES}/e2e-stack.sh" up
COMPOSE_FILES=$'a.yaml\nb.yaml\n' expect "a.yaml:b.yaml" bash "${GATES}/e2e-stack.sh" compose-file
COMPOSE_FILES=$' \n ' expect "compose_files is empty" bash "${GATES}/e2e-stack.sh" up
image="mcr.microsoft.com/playwright@sha256:$(printf '%064d' 0)"
PLAYWRIGHT_IMAGE="${image}" PASS_ENV=$'ONE\nTWO' expect "--env ONE --env TWO" bash "${GATES}/in-browser-image.sh" true
# Bombadil needs the Chromium of the image (NDO-BUG-06).
: >"${WORK}/spec.js"
PLAYWRIGHT_BROWSERS_PATH="${WORK}" SPEC="${WORK}/spec.js" BASE_URL=x TIME_LIMIT=1s \
	expect "no Chromium in ${WORK}" bash "${GATES}/bombadil.sh"
[[ "${failed}" -eq 0 ]] && echo "stack tests ok"
exit "${failed}"
