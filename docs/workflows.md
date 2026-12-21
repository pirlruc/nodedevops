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
| dist | `node-dist.yml` on `fixtures/site`, built twice and compared |
| gate-tests | Unit tests of the scripts, then one injected fault for each gate |

## security.yml

Every Friday, the shared workflows scan secrets, code, and dependencies, run Scorecard (advisory), and check the token expiry.
This repository publishes no image, so no image is scanned.

## weekly.yml

Every Friday, `node-mutation.yml` runs on `fixtures/mutation`.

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

## node-mutation.yml

Runs StrykerJS from the lockfile of the caller. Call it from a schedule, not from a pull request. The `reporters` list of the Stryker configuration must contain `json`.

The score is the share of killed and timed-out mutants. Ignored mutants and mutants that do not compile do not count. The job fails when the score is under the floor, when no mutant was scored, or when the run did not finish.

The floor is `mutation_score` when it is over 0. Otherwise it is `mutation_score_min` of the pinned node profile, read with `guardrails_token`, or 70.

## node-dist.yml

Runs `build_command` and packs `dist_directory` into `file_name`. Equal content gives an equal SHA-256, because names, times, owners, and modes are normalized. `SOURCE_DATE_EPOCH` is the time of the commit.

| Input | Use |
| --- | --- |
| `file_name` | Name of the tarball. Required |
| `artifact_name` | Artifact to pass as `release_artifact` to `common-release-sign`. Default `release-assets` |
| `check_tag_version` | Fails when the tag is not the version in `package.json` |
| `verify_reproducible` | Builds twice and fails when the results differ |

The artifact also holds a `.sha256` file, and the output `sha256` has the value. A missing or empty `dist_directory` fails.
