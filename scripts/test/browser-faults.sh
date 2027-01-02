#!/usr/bin/env bash
# Inject one fault at a time into the web fixture. Each browser gate must pass
# on the clean fixture and fail on its fault. Needs Docker, and npm ci in
# fixtures/web and scripts/browser. Docker must be able to mount TMPDIR.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
export GATES="${ROOT}/scripts"
WORKSPACE="$(mktemp -d)"
export WORKSPACE
export WEB_PORT=8098 BASE_URL=http://127.0.0.1:8098 COMPOSE_FILES=compose.yaml COMPOSE_PROJECT_NAME=nodedevops-faults
PLAYWRIGHT_IMAGE="$(sed -n 's/^ *playwright_image: *\(mcr[^ ]*\).*/\1/p' "${ROOT}/.github/workflows/ci.yml")"
export PLAYWRIGHT_IMAGE
STACK="${GATES}/e2e-stack.sh"
failed=0

mkdir "${WORKSPACE}/web"
cp -R "${ROOT}/fixtures/web/." "${WORKSPACE}/web"
cd "${WORKSPACE}/web"
trap 'bash "${STACK}" down >/dev/null 2>&1; rm -rf "${WORKSPACE}" "${PROFILE_DIR:-}"' EXIT
bash "${STACK}" up >"${WORKSPACE}/log" 2>&1 || {
	cat "${WORKSPACE}/log"
	exit 1
}

# The browser profile is outside the fixture, as in the workflow.
PROFILE_DIR="$(mktemp -d)"
export PROFILE_DIR
image() { bash "${GATES}/in-browser-image.sh" "$@"; }
export PASS_ENV="AXE_PAGES PWA_API_PATHS SPEC TIME_LIMIT"
export SPEC=counter.bombadil.js TIME_LIMIT=20s

run_gate() {
	local pwa="${GATES}/browser/pwa.mjs" profile="${PROFILE_DIR}/profile"
	case "$1" in
	e2e) COMMAND="npx --no-install playwright test --reporter=list" image bash "${GATES}/run-command.sh" test_command ;;
	axe) image node "${GATES}/browser/axe.mjs" ;;
	pwa) rm -rf "${profile}" && image node "${pwa}" before "${profile}" ;;
	update) run_gate pwa && bash -e -c "${UPDATE}" && image node "${pwa}" after "${profile}" ;;
	property) image bash "${GATES}/bombadil.sh" ;;
	esac
}

# expect pass|fail <text in the log> <gate> [fault command run in the fixture]
expect() {
	local want="$1" text="$2" gate="$3" fault="${4:-:}" got=pass
	# The stack mounts the directories, so replace the files and keep them.
	rm -rf public/* e2e/*
	cp -R "${ROOT}/fixtures/web/public/." public
	cp -R "${ROOT}/fixtures/web/e2e/." e2e
	bash -e -c "${fault}"
	run_gate "${gate}" >"${WORKSPACE}/log" 2>&1 || got=fail
	if [[ "${got}" == "${want}" ]] && grep -qF -- "${text}" "${WORKSPACE}/log"; then
		echo "ok   ${gate}: ${text}"
	else
		echo "FAIL ${gate}: want ${want} with '${text}', got ${got}"
		tail -n 25 "${WORKSPACE}/log"
		failed=1
	fi
}

# A one-shot service must end with 0, however early or late it ends (NDO-BUG-03).
# stack_expect pass|fail <text in the log> <command of the one-shot service>
stack_expect() {
	local want="$1" text="$2" command="$3" got=pass
	local image
	image="$(sed -n 's/^ *image: *//p' compose.yaml | head -n 1)"
	printf 'services:\n  once:\n    image: %s\n    restart: "no"\n    command: ["sh", "-c", "%s"]\n' \
		"${image}" "${command}" >once.yaml
	COMPOSE_FILES="compose.yaml once.yaml" bash "${STACK}" up >"${WORKSPACE}/log" 2>&1 || got=fail
	if [[ "${got}" == "${want}" ]] && grep -qF -- "${text}" "${WORKSPACE}/log"; then
		echo "ok   stack: ${command}"
	else
		echo "FAIL stack: '${command}' want ${want} with '${text}', got ${got}"
		tail -n 25 "${WORKSPACE}/log"
		failed=1
	fi
	COMPOSE_FILES="compose.yaml once.yaml" bash "${STACK}" down >/dev/null 2>&1
}

stack_expect pass "every service is in order" "exit 0"
stack_expect fail "once exited with 1" "sleep 15; exit 1"
bash "${STACK}" up >"${WORKSPACE}/log" 2>&1

export AXE_PAGES="/" PWA_API_PATHS="/api/"
export UPDATE="sed -i 's/build 1/build 2/' public/app.js public/sw.js"
in_sw() { echo "sed -i '$1' public/sw.js"; }

expect pass "1 passed" e2e
expect fail "1 failed" e2e "sed -i 's/Math.max(0, \(.*\));/\1;/' public/app.js"
expect fail "No tests found" e2e "rm e2e/*"

expect pass "axe: ok" axe
expect fail "color-contrast at #greeting" axe "echo '#greeting { color: light-dark(#ccc, #eee); }' >>public/app.css"
expect fail "/ (dark): color-contrast" axe "echo '#greeting { color: light-dark(#222, #333); }' >>public/app.css"
expect fail "html-has-lang at html" axe "sed -i 's/ lang=\"en\"//' public/index.html"
AXE_PAGES="/none" expect fail "HTTP 404" axe
AXE_PAGES="/index.html" expect fail "the browser ended at /" axe "echo 'if (location.pathname !== \"/\") location.replace(\"/\");' >>public/app.js"
AXE_PAGES="/" expect fail "the browser ended at /?error=1" axe "echo 'if (!location.search) location.replace(\"?error=1\");' >>public/app.js"
AXE_PAGES="" expect fail "axe_pages is empty" axe

expect pass "pwa before: ok" pwa
expect fail "the page has no manifest" pwa "sed -i '/manifest/d' public/index.html"
expect fail "the manifest has no name" pwa "sed -i '/\"name\"/d' public/app.webmanifest"
expect fail "the icon /icon.svg does not load" pwa "rm public/icon.svg; $(in_sw 's|, "/icon.svg"||')"
expect fail "no service worker is active" pwa "sed -i '/serviceWorker/d' public/app.js"
expect fail "does not come from the service worker" pwa "$(in_sw 's/event.respondWith.*/event.respondWith(fetch(event.request));/')"
expect fail "/app.js does not load" pwa "$(in_sw 's|"/app.js", ||')"
expect fail "holds the API answer /api/greeting" pwa "$(in_sw 's|"/app.js",|"/app.js", "/api/greeting",|')"
PWA_API_PATHS="" expect fail "pwa_api_paths is empty" pwa
# A storage state with localStorage only has no cookies (NDO-BUG-04).
echo '{"origins":[{"origin":"http://127.0.0.1:8098","localStorage":[{"name":"token","value":"x"}]}]}' >state.json
STORAGE_STATE=state.json PASS_ENV="${PASS_ENV} STORAGE_STATE" expect pass "pwa before: ok" pwa

expect pass "pwa after: ok" update
UPDATE=":" expect fail "did not change a script" update
UPDATE="sed -i 's/build 1/build 2/' public/app.js" expect fail "still has the old code" update

expect pass "no violation" property
expect fail "neverBelowZero" property "sed -i 's/Math.max(0, \(.*\));/\1;/' public/app.js"

exit "${failed}"
