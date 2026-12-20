# Before the release

`@eolent/crm` builds against the **released** kit (`@eolent/api-client`, `core`, `shell` and `ui` from npm, exact versions in `packages/crm/package.json`), so, unlike the backend repository, nothing here is packed from source. No package of this repository has been published. This list is what the release switches.

The backend repository (`eolent-crm-dotnet`) builds the kernel from source until David releases it; its own `docs/before-release.md` item 9 points here. The golden description this package is generated from is the one that backend produces, so the release order of `docs/releasing.md` holds: release the .NET module first, then take its description again.

## What to switch at the release

1. **Release the backend** (`eolent-crm-dotnet`, version `V`), then in a pull request here:
   - take its description again: `pnpm api:refresh <path to openapi/crm.v1.json>` and `pnpm api:generate`;
   - set `version` in `packages/crm/package.json` to `V`;
   - set the kit's devDependencies and peer range to the kit release `V` (one version for all of Eolent, hub ADR 0024), and `kit` in `scripts/consumer-smoke.ts`;
   - move the `Unreleased` entries of `packages/crm/CHANGELOG.md` into the section of `V`.
2. Make the repository **public** (the add-on is open source, CRM plan decision CRQ2) and create the ruleset of the `main` branch: GitHub's plan does not offer rulesets on a private repository, so until then pull requests are merged by the maintainer after green checks.
3. Set up npm trusted publishing and the `release` environment, and the variable `PUBLISH_ENABLED`, as `docs/releasing.md` says. Nothing in this repository publishes by itself.
4. Add the repository to the catalog entry of the module in the hub (`modules/catalog.json`: the `crm` entry names `@eolent/crm`), together with the backend's `docs/catalog-entry.json`.
5. Hooking the timeline and the profile section into the Parties company and person pages needs a related-part seam in `@eolent/parties` (plan open question 1); until it exists an application puts `CrmTimeline` and `CrmProfileSection` on those pages itself.
6. The release notes of the backend say that hosts install `FilesModule` before `CrmModule`; the screens show the body of a logged message only when the backend can open it, so no switch is needed here.
