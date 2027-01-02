# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.12.0] - 2027-01-02

### Stricter gates

These cases passed before and now fail. Check them before you move the pin:

- A `statement_coverage`, `branch_coverage`, or `mutation_score` below the profile, or a `max_complexity` above it, fails unless `docs/guardrail-deviations.yml` has a current entry with that `key` and `repo_value` (CI-067, NDO-AUDIT22-001).
- `node-quality` fails with an empty `format_command`, unless the record has a current `NODE-RUN-002` entry. Before, it only warned.
- `node-mutation` fails when the timed-out mutants are more than `mutation_timeout_max_percent` of the scored ones, 10 by default (NODE-TEST-005, NDO-MUTTIMEOUT-001).
- `node-e2e` and `node-ui-property` fail when `playwright_image` has no version tag, or another version than the installed `@playwright/test` (CI-018).
- The stack is judged after `docker compose up`: a one-shot service that fails late, and a service with fewer containers than its replicas, now fail. A one-shot service that ends with 0 early now passes.
- The axe check compares the path and the query, so a redirect to the same path with another query fails. A trailing slash no longer counts.

### Added

- `upload-scans` jobs in `ci.yml` and `security.yml` send the scan reports of this repository to DefectDojo, only while the variable `DEFECTDOJO_URL` is set (CI-071, NDO-PIN-001).
- `runs_on` input on each reusable, a JSON value with the default `"ubuntu-24.04"` (NDO-NJORD-001).
- `node-mutation` inputs `mutation_timeout_max_percent` and `artifact_name`. The report is uploaded for one day, also after a failure.
- `jsx-coverage.mjs`, which `node-quality` offers to `test_command` as `JSX_COVERAGE_HOOK`, corrects the line coverage of JSX modules under `node --test` (NODE-TEST-002, NDO-JSXCOV-001).

### Fixed

- The PWA check applies the `localStorage` of `storage_state`, accepts a state without cookies, and keeps its browser profile outside the checkout.
- The axe check skips a frame that detaches, Bombadil names a missing Chromium, and the complexity rule leaves data and style files alone.
- `max_complexity` is validated as a whole number, not as a percentage.
- The `devops_ref` guard compares the caller with the repository of the workflow, not with an owner name.

### Changed

- BREAKING: the licence of the repository changes from MIT to Apache-2.0. `LICENSE` and `NOTICE` hold the terms (SC-LIC-003, NDO-NJORD-001).
- Pins guardrails 1.25.3, github-scaffold 1.25.4, and commondevops v6.36.1. A caller of `node-quality` or `node-mutation` needs no change for this.
- `ci.yml` passes `scaffold_token` to `ops-repo-ci` and turns on its Dependabot policy check (NDO-PIN-001).
- The fixtures move to StrykerJS 10.2.0, knip 6.58.0, typescript-eslint 8.77.0, Playwright 1.66.1, and Bombadil 0.9.0. `minimatch` is 11.0.26, which closes GHSA-p9q2-3w37-w9wr and GHSA-69rp-mmxg-f33g (SC-DEP-006).
- The Dependabot ignores carry a Guardrail ID and a review date, and each entry attaches the git registry (SC-DEP-003, SC-DEP-005).
- Dependabot updates the `node` image of the Compose fixture, held at Node 24 with the workflows (NODE-RUN-001).

### Removed

- The unused copies of the commondevops suppression checker in `scripts/`.

## [1.11.0] - 2026-12-23

### Stricter gates

This case passed before and now fails. Check it before you move the pin:

- Each reusable stops when `devops_ref` is not a full commit SHA or a release tag (`X.Y.Z`). A branch name such as `main` ran the scripts of whatever the branch held (CI-034, NDO-REFGUARD-001).

### Added

- The weekly run opens an issue when the default `node_version` is within 90 days of its end of life (NDO-EOL-001).

### Changed

- Pins commondevops v6.33.0. The seven files of the suppression checker are the copies of that release, and `check_vendored_copies` compares them on each pull request (NDO-VENDOR-001).

## [1.10.0] - 2026-12-22

### Stricter gates

These cases passed before and now fail. Check them before you move the pin:

- `node-quality` fails a function with a cyclomatic complexity over `max_complexity`, which reads `max_cyclomatic_complexity` of the pinned node profile, or 8. The rule goes on top of the caller's ESLint config, so a config that raises or turns off `complexity`, and an inline `/* eslint complexity: ... */` comment, no longer pass. ESLint must be in the caller's lockfile (NODE-CPLX-001, CI-051, NDO-PROFILE-001).
- With an Istanbul JSON summary, the line percentage must also meet `statement_coverage`. Before, only statements were checked (NODE-TEST-002).

### Added

- `node-quality` input `max_complexity`.
- `node-quality` warns when `format_command` is empty or `run_knip` is false, because the node profile requires both (NODE-RUN-002, NODE-QUAL-003).
- The `profile` job of `ci.yml` fails when a fallback floor of the workflows differs from the pinned node profile (CI-022).

### Changed

- The Playwright report of `node-e2e` and the trace of `node-ui-property` are kept for 1 day instead of 7 (CI-041, NDO-RETAIN-001).
- Pins commondevops v6.31.0 (CI-034). The `checkout-guardrails` action in the reusables is unchanged since v6.29.0.

## [1.9.0] - 2026-12-21

### Stricter gates

These cases passed before and now fail. Check them before you move the pin:

- `strict_tsconfigs`, `compose_files`, or `test_env` on several lines: every line after the first was skipped. Each entry now counts (NDO-COMPLETE-001).
- `strict_tsconfigs` follows project references. A solution file with only `references` passed without reading them (NODE-RUN-002).
- A coverage or mutation report from before the run is deleted first. A command that writes none fails, also when the report is in the checkout (CI-035).

### Added

- `node-quality.yml` takes `format_command`, run before the lint (NODE-RUN-002, NDO-SELFLINT-001).
- The accessibility check lists the results that axe cannot decide, so that a person can review them.

### Fixed

- An LCOV percentage could be 0.01 too low, for example 56.99 for 57 of 100 lines.

### Changed

- The gate scripts of this repository pass Prettier, ESLint with a complexity limit of 8, and `node --check` (NODE-CPLX-001).
- The CI pins commondevops v6.29.0 and runs the suppression check of the pin (NDO-CMN-003).
- The README and the examples pin 1.9.0, and a test compares them with this changelog.

## [1.8.0] - 2026-12-21

### Fixed

- `node-quality.yml`: the coverage and the strict TypeScript check ended with success and checked nothing when the path of the script had a symbolic link, for example on a self-hosted runner. A caller with this setup can see a first failure (NDO-LINKMAIN-001).
- Calls for one directory no longer cancel each other when the Node version or the artifact name differs (NDO-CONC-001).

### Added

- `node-quality.yml` and `node-mutation.yml` take `concurrency_suffix`.

### Changed

- `node-quality.yml` and `node-mutation.yml` read the pinned profile with the shared `checkout-guardrails` action.
- The scripts of this repository keep 95% coverage, the CI has one job `required` over all others, and `fixtures/harness/cases.yml` has the calls for the caller harness of commondevops.
- The CI calls commondevops v6.28.0 with the default images, and `security.yml` calls `devops-security-orchestrator`.
- The quality fixture uses eslint 10.17.0, knip 6.56.0, and typescript-eslint 8.75.0. Dependabot holds TypeScript below 6.1 and the Node types at 24 (NDO-DEPS-001).

## [1.7.0] - 2026-12-21

### Added

- `node-e2e.yml` starts the Compose stack of the caller once, runs Playwright in a digest-pinned image, and uploads the report (NODE-TEST-004).
- `run_axe` checks a list of pages against WCAG 2.2 A and AA in the light and the dark theme (WEB-A11Y-001).
- `run_pwa` checks the manifest, the offline start, the caches, and an update of an installable app.
- `node-ui-property.yml` explores an app with Bombadil and checks temporal properties. It is experimental.
- `weekly.yml` also runs the property gate and one injected fault for each browser check.

## [1.6.0] - 2026-12-21

### Added

- `node-mutation.yml` runs StrykerJS from the caller lockfile and fails under the score floor (NODE-TEST-005). A run without a scored mutant fails.
- `node-dist.yml` builds a static site and packs it into a deterministic tarball for `common-release-sign`.
- `weekly.yml` runs the mutation gate on the fixture of this repository.

## [1.5.0] - 2026-12-21

These cases passed before and now fail in `node-quality.yml`. Check them before you move the pin:

- a coverage report without a number, for example the `Unknown` that Istanbul writes when no file was measured
- a coverage floor that is not a number
- an empty lint, typecheck, or test command
- a command such as `a | b` or `a; b` in which `a` fails

### Added

- `coverage_report` names the report. A path that ends in `.info` is read as LCOV.
- The secret `guardrails_token` reads the coverage floors from the node profile that the caller pins.
- `strict_tsconfigs` fails when a tsconfig turns off `strict` (NODE-RUN-002).
- `run_knip` fails on unused files, exports, and dependencies (NODE-QUAL-003).
- `i18n_command` and `bundle_budget_command` run the checks of the caller.
- CI injects one fault for each gate and requires a failure.

### Changed

- `statement_coverage` and `branch_coverage` default to 0, which means the pinned profile or 95. The result is the same as before without `guardrails_token`.
- Self-CI and the weekly security run pin commondevops v6.23.0. CI also checks suppressions, the issue manifest, workflow policy, and CodeQL.
- `docs/guardrails` and `.github/scaffold` are 1.23.0.
- `scripts/check-ci-local.sh` runs every local check and fails when a tool is missing. `scripts/check-ci-docker.sh` is gone (CI-008).
- Dependabot also updates the fixtures.
- `actions/setup-node` is v7.2.0.

### Fixed

- Two calls in one workflow no longer cancel each other when they work on different directories (CI-058).

## [1.4.0] - 2026-12-15

### Added

- `node-quality.yml` accepts an optional `build_command` input (default `""`). When non-empty, it runs after coverage enforcement, reusing the already-installed `node_modules`.

## [1.3.0] - 2026-11-24

### Added

- Self-CI calls `ops-repo-ci` from commondevops v6.10.0. A Friday schedule runs the same reusable with Scorecard.

## [1.2.0] - 2026-11-24

### Added

- `ci.yml` calls `node-quality` on `fixtures/smoke`.

### Changed

- Self-CI pins commondevops v6.9.0.
- `gitsubmodule` is outside the multi-ecosystem Dependabot group (SC-DEP-004).
- The security policy names private vulnerability reporting.

## [1.1.0] - 2026-11-21

### Added

- `ci.yml` runs doc verification, scaffold verification, secret scanning, and Scorecard.
- Dependabot updates are one multi-ecosystem group.

### Removed

- The unused Dockerfile. Callers install Node with `actions/setup-node`.

### Changed

- `docs/guardrails` is 1.17.0 and `.github/scaffold` is 1.14.0.
- `checkout_token` is passed to the nodedevops checkout.

## [1.0.0] - 2026-11-20

### Added

- `node-quality.yml` runs ESLint, tsc, tests, coverage floors, and npm audit.
- Digest-pinned Node 24 CI image running as uid 10001.
