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
| smoke | `node-quality.yml` on `fixtures/quality`, a small TypeScript project |
| gate-tests | Unit tests of the scripts, then one injected fault for each gate |

## security.yml

Every Friday, the shared workflows scan secrets, code, and dependencies, run Scorecard (advisory), and check the token expiry.
This repository publishes no image, so no image is scanned.

## node-quality.yml

Callers pin the workflow and pass the same value as `devops_ref`. The caller owns the commands.

| Order | Step | Input | Fails when |
| --- | --- | --- | --- |
| 1 | Lint | `lint_command` | The command is empty or fails |
| 2 | Typecheck | `typecheck_command` | The command is empty or fails |
| 3 | Strict TypeScript | `strict_tsconfigs` | A listed tsconfig turns off `strict` or one of its parts |
| 4 | Unused code | `run_knip` | knip reports a file, an export, or a dependency |
| 5 | Translations | `i18n_command` | The command fails |
| 6 | Test | `test_command` | The command is empty or fails |
| 7 | Coverage | `coverage_report` | The report is missing, has no number, or is under a floor |
| 8 | Build | `build_command` | The command fails |
| 9 | Bundle budget | `bundle_budget_command` | The command fails, or `build_command` is empty |
| 10 | Audit | none | `npm audit` finds a high or critical advisory |

Steps 3, 4, 5, 8, and 9 run only when their input is set. Commands run in a login Bash shell with `-e -o pipefail`, so `a | b` and `a; b` fail when `a` fails.

### Coverage report

`coverage_report` is an Istanbul JSON summary, or an LCOV file when the path ends in `.info`. LCOV has no statement counts, so the line counts stand for the statements.

### Coverage floors

The first match applies:

1. `statement_coverage` and `branch_coverage`, when they are over 0.
2. The node profile at the `docs/guardrails` pin of the caller, when the caller passes the secret `guardrails_token`. The job fails when it cannot read the profile.
3. 95 for both.

`checkout_token` is optional and is used only when this repository is private.
