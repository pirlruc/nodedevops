# AI agent handoff — nodedevops

Reusable Node and TypeScript quality workflow. Callers pin a commit or tag and pass the same value as `devops_ref`.

## Pins

| Item | Value |
|------|-------|
| Published tag | 1.4.0 (`7b21c748677de117970eaf8dfdc06b0c2c7fcc48`) |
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

A caller must grant every permission that the called workflow requests (CI-028, CI-031). With one missing, the run fails at startup with no jobs.

The `ci-lint` and `ci-supply-chain` images are private packages that this repository cannot pull, so CI passes the public runner image. `devops-security-orchestrator` has no image input, so `security.yml` calls its parts.

The scaffold sync rewrites `scripts/check-submodule-pins.sh`: it drops the scaffold check and keeps old values. Restore the file after a sync.

*Last updated: 2026-12-21. Wave 9: current guardrails, scaffold, and shared gates.*
