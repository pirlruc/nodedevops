# AI agent handoff — nodedevops

Reusable Node and TypeScript quality workflow. Callers pin a commit or tag and pass the same value as `devops_ref`.

## Pins

| Item | Value |
|------|-------|
| Published tag | 1.6.0 (`bd1d4e512c0d81e156722cf17f68fe143f3e3cb5`). 1.7.0 follows with this change |
| guardrails | 1.23.0 (`dbf920f7bdf22f763221895a05be995aa1bb6bc5`) |
| github-scaffold | 1.23.0 (`6147210a9d803e4d94833f325843cd50dc27fa9b`), archetype `infra` |
| commondevops | v6.23.0 (`2fe57b6a983d618da9560966d8f31cb88e3e1537`) |

## Commands

```bash
sh scripts/check-ci-local.sh
```

It needs Docker, git, npm, and uv, and it fails when one is missing. The policy checks and tool versions come from commondevops at the `ops-repo-ci` pin.

## Known pitfalls

The analog submodules are private. Dependabot clones them with the `DEPENDABOT_GITHUB_TOKEN` secret through the `github-private` registry (CI-056). A public caller checkout does not clone them unless it has a read token. The coverage floors come from the inputs, or from the pinned profile when the caller passes `guardrails_token`. Without both they are 95, so a caller needs no token.

`node-quality` moves its scripts out of the workspace, so the linters of the caller do not see them. The tests are in `scripts/test/`. A new gate needs a clean case and a fault in `quality-faults.sh`.

`browser-faults.sh` takes three minutes. The local run starts it only when a browser file changed, or with `CHECK_BROWSER=1`. When `@playwright/test` in `fixtures/web` changes, change `playwright_image` in `ci.yml` and `weekly.yml` too.

`fixtures/mutation` overrides two transitive packages of StrykerJS that have advisories. Remove the overrides when StrykerJS moves past them.

`.gitignore` excludes `dist/` at every level, so no fixture directory can have that name.

CodeQL reports a checkout with a `*ref*` input in a reusable workflow that no job here calls (`actions/untrusted-checkout/medium`). Give each new workflow a self-test in `ci.yml` or `weekly.yml`.

A caller must grant every permission that the called workflow requests (CI-028, CI-031). With one missing, the run fails at startup with no jobs.

The `ci-lint` and `ci-supply-chain` images are private packages. This repository has read access in the settings of each package. Without it, the container jobs stop with `manifest unknown`. `ops-repo-ci` needs `mount_runner_git: true` with them, or gitleaks fails because the image has no git. Scorecard fails in a `security.yml` run on a feature branch, because it supports only `main`.

Run `issues-sync.py` right after a merge that marks a task as done. The scaffold job on `main` fails while a done item is still open on GitHub.

The scaffold sync rewrites `scripts/check-submodule-pins.sh`: it drops the scaffold check and keeps old values. Restore the file after a sync.

*Last updated: 2026-12-21. Wave 9: current guardrails, scaffold, and shared gates.*
