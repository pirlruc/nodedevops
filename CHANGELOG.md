# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Self-CI and the weekly security run pin commondevops v6.23.0. CI also checks suppressions, the issue manifest, workflow policy, and CodeQL.
- `docs/guardrails` and `.github/scaffold` are 1.23.0.
- `scripts/check-ci-local.sh` runs every local check and fails when a tool is missing. `scripts/check-ci-docker.sh` is gone (CI-008).
- Dependabot also updates the fixtures.

### Fixed

- Two calls in one workflow no longer cancel each other when they work on different directories (CI-058).

### Added

- `docs/issues.yml` proposes an axe accessibility check (NDO-A11Y-001). No workflow changes.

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
