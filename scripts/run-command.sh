#!/usr/bin/env bash
# Run a caller command from the COMMAND variable. An empty command fails, and
# so does a failure in the middle of a list or a pipe (CI-035).
# Usage: run-command.sh <input name>
# Env: COMMAND, and FRESH_REPORT, a report that the command must write. An older
# copy is deleted first, so that it cannot pass in place of a new one.
set -euo pipefail

if [[ -z "${COMMAND//[[:space:]]/}" ]]; then
	echo "::error::$1 is empty. A gate without a command is not a pass" >&2
	exit 1
fi
if [[ -n "${FRESH_REPORT:-}" ]]; then
	rm -f -- "${FRESH_REPORT}"
fi
exec bash -l -e -o pipefail -c "${COMMAND}"
