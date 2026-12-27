# Releasing

`@eolent/crm` is released from this repository, together with the .NET module (eolent-crm-dotnet) and with the same version (hub ADR 0013; one version for all of Eolent, hub ADR 0024). The release workflow (`.github/workflows/release.yml`) is the kit's ([eolent-react `docs/releasing.md`](https://github.com/eolent/eolent-react/blob/main/docs/releasing.md)) for one package: on a `v*` tag it checks the version against the tag and the trademark gate (only `X.Y.Z-alpha.N` or `X.Y.Z-alpha.N.M` until `TRADEMARK_CLEARED` is set), builds, tests, packs and checks the tarball, installs it with the kit from npm, writes the SBOM and attests the tarball; it publishes only when `PUBLISH_ENABLED` is `true` and the maintainer approves the `release` environment. A prerelease goes to the dist-tag `latest` while the package has no stable version on npm (an alpha is what a person who installs the package without a version should get), and to `next` once it has one, so `latest` never leaves a stable version for an alpha (the rule of eolent-react's release workflow).

## One-time setup (the maintainer)

1. npmjs.com, `@eolent/crm`, Settings, Trusted Publisher: GitHub Actions, organisation `eolent`, repository `eolent-crm-react`, workflow `release.yml`, environment `release` (it replaces the trusted publisher of eolent-react, which published `0.1.0-alpha.1`; a version is published from one repository only).
2. GitHub, repository settings: the environment `release` with the maintainer as required reviewer, and the repository variable `PUBLISH_ENABLED` set to `true`.
3. ReviewBot: register the repository in the gate of the project.

## To release

One version for all of Eolent (hub ADR 0024): the module is released with every kit release, with the kit's version, even when nothing in it changed, and its .NET and React implementations release together. A fix between two kit releases takes the kit's version with one more number (`0.2.0-alpha.9.1`), which sorts after it and before the next kit release.

1. Release the .NET module of the same version first (eolent-crm-dotnet), so the golden description is final.
2. In a pull request: the `version` in `packages/crm/package.json`, the `Unreleased` entries of `packages/crm/CHANGELOG.md` moved into a section of the version, the copy of the description (`pnpm api:refresh` from the .NET release, `pnpm api:generate`), the kit's devDependencies and peer range if the kit moved. All checks green.
3. Tag the merge commit with `v` and the version (`vX.Y.Z-alpha.N`, or `vX.Y.Z-alpha.N.M` for a fix) once CI is green on it, and push the tag. The tag must equal the version, or the workflow stops.
4. Approve the `release` environment.
5. Add or update the module's entry in the hub's `modules/catalog.json`.
