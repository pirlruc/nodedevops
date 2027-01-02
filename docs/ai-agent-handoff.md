# AI agent handoff — nodedevops

Reusable Node and TypeScript quality workflow. Callers pin a commit or tag and pass the same value as `devops_ref`.

## Pins

| Item | Value |
|------|-------|
| Published tag | 1.12.0 (PR #110, 2027-01-02). Read the commit with `git rev-list -n1 1.12.0` |
| guardrails | 1.25.3 |
| github-scaffold | 1.25.4, archetype `infra` |
| commondevops | v6.36.1 (`2773fc57e3d6676584008f00a633f1a1950cedda`). No copy of the suppression checker is kept: the job runs the checker of the pin (`pinned_script`) |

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
| TypeScript 7 | Waits for typescript-eslint. The limit is in `.github/dependabot.yml`, review 2027-03-31 |
| Licence | Apache-2.0 from the next release (`LICENSE`, `NOTICE`). Run `issues-sync.py` after the merge. NDO-NJORD-001 stays open for T4, the owner rewrite on the local `feature-njordlabs-move` branch |
| Move to NjordLabs | The `repository: pirlruc/nodedevops` checkouts and the `pirlruc/commondevops` pins still name the owner |
| Mutation and other epics | AXEANON, MUTGROUPS, STICKYBAR, and TEXTFILL are open |
| `guardrails-report` through commondevops | The pin now has `common-guardrails-report`. The scaffold-seeded workflow stays |
| DefectDojo upload | `upload-scans` runs only with the variable `DEFECTDOJO_URL`, plus the `CF_ACCESS_CLIENT_*` secrets behind Cloudflare Access. Not run on GitHub yet |
| Dependabot #105 and #108 | #108 is folded into feature-wave22. #105 (minimatch 11.0.31) is too young until 2027-01-05; the branch has 11.0.26. Close both after the merge, or let Dependabot do it |

## Known pitfalls

The `--test-coverage` source maps apply only with `--enable-source-maps`. A coverage experiment without that flag shows the generated code and hides NDO-JSXCOV-001. Node 22 fails on a `registerHooks` load hook next to a CommonJS dependency, so `jsx-coverage.mjs` uses it only from Node 24.

A host with the Debian `eslint` package resolves it from `/usr/share/nodejs`, so the test "a package without eslint fails" fails there. It passes in the Node container of local CI.

`e2e-stack.sh up` does not use `--wait`. `compose-settle.mjs` judges the stack, as `compose_settle.py` of containerdevops does.

The analog submodules are private. Dependabot clones them with the `DEPENDABOT_GITHUB_TOKEN` secret through the `github-private` registry (CI-056). A public caller checkout does not clone them unless it has a read token. The coverage floors come from the inputs, or from the pinned profile when the caller passes `guardrails_token`. A looser input needs a deviation entry (`scripts/deviations.mjs` reads it, block style only). Without both they are 95, so a caller needs no token.

The scripts follow `eslint.config.mjs` and `.prettierrc.json`. `run-all.sh` takes ESLint and Prettier from `fixtures/quality`, so update them there. `docs.test.mjs` fails until the README and the examples pin the newest release of `CHANGELOG.md`: change all three in the release pull request.

A list input takes spaces and line breaks. Shell code reads it with `read -r -d '' -a`, not `read -r -a`, which stops at the first line.

`node-quality` moves its scripts out of the workspace, so the linters of the caller do not see them. The tests are in `scripts/test/`. A new gate needs a clean case and a fault in `quality-faults.sh`.

`browser-faults.sh` takes three minutes. The local run starts it only when a browser file changed, or with `CHECK_BROWSER=1`. When `@playwright/test` in `fixtures/web` changes, change `playwright_image` in `ci.yml` and `weekly.yml` too.

`fixtures/mutation` overrides two transitive packages of StrykerJS that have advisories. Remove the overrides when StrykerJS moves past them.

`.gitignore` excludes `dist/` at every level, so no fixture directory can have that name.

CodeQL reports a checkout with a `*ref*` input in a reusable workflow that no job here calls (`actions/untrusted-checkout/medium`). Give each new workflow a self-test in `ci.yml` or `weekly.yml`.

A caller must grant every permission that the called workflow requests (CI-028, CI-031). With one missing, the run fails at startup with no jobs.

The `ci-lint` and `ci-supply-chain` images are private packages. This repository has read access in the settings of each package. Without it, the container jobs stop with `manifest unknown`. `ops-repo-ci` needs `mount_runner_git: true` with them, or gitleaks fails because the image has no git. Scorecard fails in a `security.yml` run on a feature branch, because it supports only `main`.

The upload pattern is `common-*-results*`. Keep the artifact names of the fixture calls outside it; `workflows.test.mjs` checks them.

A Debian host Node cannot run the TypeScript tests of `fixtures/quality`. Use the Node container.

Run `issues-sync.py` right after a merge that marks a task as done. The scaffold job on `main` fails while a done item is still open on GitHub.

The scaffold sync rewrites `scripts/check-submodule-pins.sh`: it drops the scaffold check and keeps old values. Restore the file after a sync.

The default branch requires `required / aggregate`, so every failed job blocks a merge. A new job in `ci.yml` goes into its `needs`, or `check_workflow_jobs` fails.

`check-complexity.mjs` loads the caller's ESLint and adds `complexity` on top of its config. Its unit test uses a stand-in `eslint` package; `quality-faults.sh` runs the real one from `fixtures/quality`.

The fallback floors in the workflows (`read-floor.mjs <key> … <fallback>`) must equal the pinned node profile. `scripts/test/profile-drift.mjs` checks them in local CI and in the `profile` job. A guardrails bump that changes the profile fails there until the fallback changes too.

Every reusable tests `devops_ref` in the step "Require an immutable devops_ref (CI-034)" before its checkout. `scripts/test/devops-ref-guard.test.sh` runs the step of each workflow, so a new reusable needs the same step.

*Last updated: 2027-01-02. Wave 22, release 1.12.0 (PR #110): audit fixes (NDO-AUDIT22-001), runs_on and owner-free guards (NDO-NJORD-001), MUTTIMEOUT and JSXCOV, commondevops v6.36.1 and the scan upload (NDO-PIN-001), the Apache-2.0 licence (NDO-NJORD-001-T1). The owner rewrite waits on the local branch feature-njordlabs-move (NDO-NJORD-001-T4).*
