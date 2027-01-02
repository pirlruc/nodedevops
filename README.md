# nodedevops

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

Reusable GitHub Actions quality gates for Node and TypeScript projects.

`node-quality.yml` runs ESLint, `tsc`, the tests with coverage floors, and `npm audit`. Strict TypeScript, unused code, translations, a build, and a bundle budget are optional inputs.

`node-e2e.yml` runs Playwright against a Compose stack, with optional accessibility and PWA checks. `node-ui-property.yml` is an experimental property test of a web UI. `node-mutation.yml` checks the StrykerJS score on a schedule. `node-dist.yml` packs a static site for a release.

Pin a workflow by commit or tag and pass the same value as `devops_ref`. Each one takes `runs_on` for the runner. A limit that is looser than the node profile needs an entry in `docs/guardrail-deviations.yml`. For `node-quality.yml`, the coverage floors default to 95% statements and lines and 95% branches, and no function may have a cyclomatic complexity over 8, whatever the ESLint config of the caller says. The test command must write a JSON summary, or an LCOV file named in `coverage_report`.

```yaml
jobs:
  node-quality:
    permissions:
      contents: read
    uses: pirlruc/nodedevops/.github/workflows/node-quality.yml@1.11.0
    with:
      devops_ref: 1.11.0
      node_version: "24"
      format_command: npx prettier --check .
```

Callers install Node with `actions/setup-node`. This repository does not publish a CI image.

## Documentation

- [Quality example](examples/call-node-quality.yml)
- [Browser example](examples/call-node-e2e.yml)
- [Workflows](docs/workflows.md)

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
