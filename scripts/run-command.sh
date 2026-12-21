#!/usr/bin/env bash
# Run a caller command from the COMMAND variable. An empty command fails, and
# so does a failure in the middle of a list or a pipe (CI-035).
# Usage: run-command.sh <input name>
set -euo pipefail

if [[ -z "${COMMAND//[[:space:]]/}" ]]; then
	echo "::error::$1 is empty. A gate without a command is not a pass" >&2
	exit 1
fi
exec bash -l -e -o pipefail -c "${COMMAND}"
