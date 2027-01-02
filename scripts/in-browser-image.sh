#!/usr/bin/env bash
# Run a command in the Playwright image, on the host network, in the current
# directory. The image has the browsers, and its digest pins them (CI-018).
# Usage: in-browser-image.sh <command> [argument]...
#
# Env:
#   PLAYWRIGHT_IMAGE  image with a digest
#   WORKSPACE         directory to mount at the same path
#   GATES             directory of these scripts
#   PASS_ENV          names of variables for the command, separated by spaces or line breaks
#   PROFILE_DIR       optional browser profile outside WORKSPACE, to mount at the same path
set -euo pipefail

if [[ ! "${PLAYWRIGHT_IMAGE:-}" =~ @sha256:[0-9a-f]{64}$ ]]; then
	echo "::error::playwright_image needs a digest (CI-018)" >&2
	exit 2
fi
args=()
read -r -d '' -a names <<<"${PASS_ENV:-}" || true
for name in COMMAND "${names[@]}"; do
	args+=(--env "${name}")
done
if [[ -n "${PROFILE_DIR:-}" ]]; then
	args+=(--volume "${PROFILE_DIR}:${PROFILE_DIR}")
fi
exec docker run --rm --init --network host --ipc host \
	--user "$(id -u):$(id -g)" --env HOME=/tmp --env CI=true --env PLAYWRIGHT_HTML_OPEN=never \
	--env BASE_URL "${args[@]}" \
	--volume "${WORKSPACE}:${WORKSPACE}" --volume "${GATES}:${GATES}:ro" --workdir "${PWD}" \
	"${PLAYWRIGHT_IMAGE}" "$@"
