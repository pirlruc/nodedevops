# AI agent handoff — nodedevops

Reusable Node and TypeScript quality workflow. Callers pin a commit or tag and pass the same value as `devops_ref`.

## Pins

| Item | Value |
|------|-------|
| Published tag | 1.11.0. Read the commit with `git rev-list -n1 1.11.0` |
| guardrails | 1.23.0 (`dbf920f7bdf22f763221895a05be995aa1bb6bc5`) |
| github-scaffold | 1.23.0 (`6147210a9d803e4d94833f325843cd50dc27fa9b`), archetype `infra` |
| commondevops | v6.33.0 (`f7932e71ccde0323e83423dc58a2633d8d1a6341`). The seven suppression files in `scripts/` are its copies; re-vendor them with every pin move (`check_vendored_copies`) |

## Commands

```bash
sh scripts/check-ci-local.sh
# Every reusable from another repository, before a tag. Use the commondevops commit that the workflows pin:
python <commondevops>/scripts/caller_harness.py push --source pirlruc/nodedevops --root .
```

It needs Docker, git, npm, and uv. `run-ops-local.sh` runs the jobs of `ci.yml` with commondevops at the pinned commit and names the jobs that only GitHub can run.

## Open work

| Item | State |
|------|-------|
| TypeScript 7 | Waits for typescript-eslint. The limit is in `.github/dependabot.yml` |

## Known pitfalls

The analog submodules are private. Dependabot clones them with the `DEPENDABOT_GITHUB_TOKEN` secret through the `github-private` registry (CI-056). A public caller checkout does not clone them unless it has a read token. The coverage floors come from the inputs, or from the pinned profile when the caller passes `guardrails_token`. Without both they are 95, so a caller needs no token.

The scripts follow `eslint.config.mjs` and `.prettierrc.json`. `run-all.sh` takes ESLint and Prettier from `fixtures/quality`, so update them there. `docs.test.mjs` fails until the README and the examples pin the newest release of `CHANGELOG.md`: change all three in the release pull request.

A list input takes spaces and line breaks. Shell code reads it with `read -r -d '' -a`, not `read -r -a`, which stops at the first line.

`node-quality` moves its scripts out of the workspace, so the linters of the caller do not see them. The tests are in `scripts/test/`. A new gate needs a clean case and a fault in `quality-faults.sh`.

`browser-faults.sh` takes three minutes. The local run starts it only when a browser file changed, or with `CHECK_BROWSER=1`. When `@playwright/test` in `fixtures/web` changes, change `playwright_image` in `ci.yml` and `weekly.yml` too.

`fixtures/mutation` overrides two transitive packages of StrykerJS that have advisories. Remove the overrides when StrykerJS moves past them.

`.gitignore` excludes `dist/` at every level, so no fixture directory can have that name.

CodeQL reports a checkout with a `*ref*` input in a reusable workflow that no job here calls (`actions/untrusted-checkout/medium`). Give each new workflow a self-test in `ci.yml` or `weekly.yml`.

A caller must grant every permission that the called workflow requests (CI-028, CI-031). With one missing, the run fails at startup with no jobs.

The `ci-lint` and `ci-supply-chain` images are private packages. This repository has read access in the settings of each package. Without it, the container jobs stop with `manifest unknown`. `ops-repo-ci` needs `mount_runner_git: true` with them, or gitleaks fails because the image has no git. Scorecard fails in a `security.yml` run on a feature branch, because it supports only `main`.

Run `issues-sync.py` right after a merge that marks a task as done. The scaffold job on `main` fails while a done item is still open on GitHub.

The scaffold sync rewrites `scripts/check-submodule-pins.sh`: it drops the scaffold check and keeps old values. Restore the file after a sync.

The default branch requires `required / aggregate`, so every failed job blocks a merge. A new job in `ci.yml` goes into its `needs`, or `check_workflow_jobs` fails.

`check-complexity.mjs` loads the caller's ESLint and adds `complexity` on top of its config. Its unit test uses a stand-in `eslint` package; `quality-faults.sh` runs the real one from `fixtures/quality`.

The fallback floors in the workflows (`read-floor.mjs <key> … <fallback>`) must equal the pinned node profile. `scripts/test/profile-drift.mjs` checks them in local CI and in the `profile` job. A guardrails bump that changes the profile fails there until the fallback changes too.

Every reusable tests `devops_ref` in the step "Require an immutable devops_ref (CI-034)" before its checkout. `scripts/test/devops-ref-guard.test.sh` runs the step of each workflow, so a new reusable needs the same step.

*Last updated: 2026-12-23. Wave 21: 1.11.0, commondevops v6.33.0, devops_ref guard, Node end-of-life watch.*
