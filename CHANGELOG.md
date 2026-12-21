# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The CI of this repository uses the default `ci-lint` and `ci-supply-chain` images, and `security.yml` calls `devops-security-orchestrator`. The reusable workflows do not change.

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
