# nodedevops

Reusable GitHub Actions quality gates for Node and TypeScript projects.

`node-quality.yml` runs ESLint, `tsc`, the tests with coverage floors, and `npm audit`. Strict TypeScript, unused code, translations, a build, and a bundle budget are optional inputs.

Pin the workflow by commit or tag and pass the same value as `devops_ref`. The coverage floors default to 95% statements and 95% branches. The test command must write a JSON summary, or an LCOV file named in `coverage_report`.

```yaml
jobs:
  node-quality:
    permissions:
      contents: read
    uses: pirlruc/nodedevops/.github/workflows/node-quality.yml@1.5.0
    with:
      devops_ref: 1.5.0
      node_version: "24"
```

Callers install Node with `actions/setup-node`. This repository does not publish a CI image.

## Documentation

- [Workflow example](examples/call-node-quality.yml)
- [Workflows](docs/workflows.md)
