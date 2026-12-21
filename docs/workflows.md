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
| e2e | `node-e2e.yml` on `fixtures/web`, with axe and the PWA checks |
| gate-tests | `scripts/test/run-all.sh`: unit tests of the scripts with a 95% floor, Prettier, ESLint with complexity 8, then one injected fault for each gate |
| required | Passes when no other job failed. A job that was skipped counts as passed |

## security.yml

Every Friday, the shared workflows scan secrets, code, and dependencies, run Scorecard (advisory), and check the token expiry.
This repository publishes no image, so no image is scanned.

## weekly.yml

Every Friday, `node-mutation.yml` runs on `fixtures/mutation` and `node-ui-property.yml` on `fixtures/web`. The job `browser-faults` injects one fault for each browser check and requires a failure.

## node-quality.yml

Callers pin the workflow and pass the same value as `devops_ref`. The caller owns the commands.

| Order | Step | Input | Fails when |
| --- | --- | --- | --- |
| 1 | Format | `format_command` | The command fails |
| 2 | Lint | `lint_command` | The command is empty or fails |
| 3 | Typecheck | `typecheck_command` | The command is empty or fails |
| 4 | Strict TypeScript | `strict_tsconfigs` | A listed tsconfig, or a project that it references, turns off `strict` or one of its parts |
| 5 | Unused code | `run_knip` | knip reports a file, an export, or a dependency |
| 6 | Translations | `i18n_command` | The command fails |
| 7 | Test | `test_command` | The command is empty or fails |
| 8 | Coverage | `coverage_report` | The test command wrote no report, or it has no number, or it is under a floor |
| 9 | Build | `build_command` | The command fails |
| 10 | Bundle budget | `bundle_budget_command` | The command fails, or `build_command` is empty |
| 11 | Audit | none | `npm audit` finds a high or critical advisory |

Steps 1, 4, 5, 6, 9, and 10 run only when their input is set. A list input takes spaces and line breaks. The report named in `coverage_report` is deleted before the test, so an old copy cannot pass. Commands run in a login Bash shell with `-e -o pipefail`, so `a | b` and `a; b` fail when `a` fails.

### Coverage report

`coverage_report` is an Istanbul JSON summary, or an LCOV file when the path ends in `.info`. LCOV has no statement counts, so the line counts stand for the statements.

### Coverage floors

The first match applies:

1. `statement_coverage` and `branch_coverage`, when they are over 0.
2. The node profile at the `docs/guardrails` pin of the caller, when the caller passes the secret `guardrails_token`. The job fails when it cannot read the profile.
3. 95 for both.

`checkout_token` is optional and is used only when this repository is private.

### Parallel calls

Calls for different directories or Node versions run side by side. When both are equal, give each call its own `concurrency_suffix`, or the later one cancels the other. `node-mutation.yml` has the same input. `node-e2e.yml`, `node-ui-property.yml`, and `node-dist.yml` use `artifact_name`, which must differ anyway.

## node-mutation.yml

Runs StrykerJS from the lockfile of the caller. Call it from a schedule, not from a pull request. The `reporters` list of the Stryker configuration must contain `json`.

The report is deleted before the run. The score is the share of killed and timed-out mutants. Ignored mutants and mutants that do not compile do not count. The job fails when the score is under the floor, when no mutant was scored, or when the run did not finish.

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

## node-e2e.yml

Starts the Compose stack of the caller once and runs every check against it. The caller job must grant `packages: read`.

| Order | Step | Input |
| --- | --- | --- |
| 1 | Build | `build_command` |
| 2 | Prepare, for example generated passwords | `prepare_command` |
| 3 | Start the stack and wait until it is healthy | `compose_files` |
| 4 | Seed. `docker compose` finds the stack by itself | `seed_command` |
| 5 | Playwright | `test_command`, `test_env` |
| 6 | Accessibility | `run_axe`, `axe_pages`, `storage_state` |
| 7 | Installable app | `run_pwa`, `pwa_api_paths`, `pwa_update_command` |

`playwright_image` needs a digest, and its version must match `@playwright/test` in the lockfile. The commands get `base_url` as `BASE_URL`. A variable reaches `test_command` only when `test_env` names it.

A variable that `prepare_command` writes to `GITHUB_ENV` is visible to the later steps and in their logs. Mask a secret with `::add-mask::`, and use generated values that live only as long as the job.

After a failure the job prints the state and the logs of the stack. The Playwright report is an artifact for 7 days.

### Accessibility

axe checks each path in `axe_pages` against WCAG 2.2 A and AA, once with a light and once with a dark color scheme. A violation names the page, the rule, and the element. The log also lists the rules that axe cannot decide, for example a contrast over an image, for a person to review. An empty list, a page with an HTTP error, and a page that redirects also fail. For pages behind a login, let `test_command` write a Playwright storage state and name the file in `storage_state`. axe finds only part of the WCAG faults.

### Installable app

The job fails when one of these is not true:

- The manifest has a name, a start address, and icons that load.
- After one visit, the app starts without a connection.
- No cache holds an answer from a path in `pwa_api_paths`. Use `none` for an app without an API.
- After `pwa_update_command` deploys a changed build, the new service worker takes over and the page runs the new scripts.

The app must be on `localhost`, `127.0.0.1`, or HTTPS, because browsers allow a service worker only there.

## node-ui-property.yml

Experimental. Bombadil explores the app for `time_limit` and checks the properties in `specification`. The stack inputs are the same as in `node-e2e.yml`. `@antithesishq/bombadil` must be in the lockfile of the caller. The trace is an artifact, and `bombadil browser test --reproduce` replays it.

Result of the evaluation on 2026-12-21 with Bombadil 0.8.1, on the counter in `fixtures/web`:

| Property | Clean app | With the lower limit removed |
| --- | --- | --- |
| The count is never below zero | Holds for 2 minutes | Violated in less than 20 seconds |
| One step changes the count by at most one | Holds for 2 minutes | Not violated |

The exploration is random, so a pass does not prove a property. The gate stays optional and scheduled. It does not replace the state model tests of NODE-TEST-006.
