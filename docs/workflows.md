# Workflows

## ci.yml

Runs on pull request and on push to `main`.

| Job | What it runs |
| --- | --- |
| pins | `common-pins-verify`. Needs no token, so Dependabot pull requests get it too |
| ops | `ops-repo-ci`: infra lint, docs, secrets and SAST, Scorecard (advisory), ignore dates, schedule liveness (advisory), workflow policy |
| suppressions | `common-suppression-diff` |
| scaffold | `common-scaffold-verify` |
| codeql | `common-codeql` for JavaScript, TypeScript, and Actions |
| smoke | `node-quality.yml` on `fixtures/smoke` |

## security.yml

Every Friday, the shared workflows scan secrets, code, and dependencies, run Scorecard (advisory), and check the token expiry.
This repository publishes no image, so no image is scanned.

## node-quality.yml

Callers pin the workflow by tag and pass the same value as `devops_ref`.
`checkout_token` is optional and is used only when this repository is private.
`build_command` is optional (`""` by default); when non-empty, it runs after test and coverage enforcement using the already-installed `node_modules`.
