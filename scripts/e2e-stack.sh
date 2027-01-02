#!/usr/bin/env bash
# Start, show, or remove the Compose stack of a browser test.
# Usage: e2e-stack.sh up|logs|down|compose-file
#
# Env:
#   COMPOSE_FILES         compose files, separated by spaces or line breaks
#   COMPOSE_PROJECT_NAME  project name, so a caller command can use the stack too
#   COMPOSE_WAIT_SECONDS  time limit until every service is in order (default: 300),
#                         see compose-settle.mjs
set -euo pipefail

read -r -d '' -a names <<<"${COMPOSE_FILES:-}" || true
if [[ ${#names[@]} -eq 0 ]]; then
	echo "::error::compose_files is empty" >&2
	exit 2
fi
files=()
for name in "${names[@]}"; do
	files+=(-f "${name}")
done
: "${COMPOSE_PROJECT_NAME:?}"

case "${1:-}" in
# The value of COMPOSE_FILE, so that docker compose in a caller command reads the same files.
compose-file) printf '%s\n' "${names[@]}" | paste -sd: - ;;
up)
	docker compose "${files[@]}" up --detach --build
	# "up --wait" judges a one-shot service wrongly.
	node "$(dirname "$0")/compose-settle.mjs" "${COMPOSE_WAIT_SECONDS:-300}" "${files[@]}"
	;;
logs)
	docker compose "${files[@]}" ps --all
	docker compose "${files[@]}" logs --no-color --tail 200
	;;
down) docker compose "${files[@]}" down --volumes --remove-orphans --timeout 20 ;;
*)
	echo "usage: e2e-stack.sh up|logs|down|compose-file" >&2
	exit 2
	;;
esac
