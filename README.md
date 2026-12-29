# eolent-crm-react

The React screens of the **CRM** add-on module of [Eolent](https://github.com/eolent/eolent): leads and deals, the record page with its timeline, the e-mail composer, pipeline settings and reports. One npm package, `@eolent/crm`. The backend is [eolent-crm-dotnet](https://github.com/eolent/eolent-crm-dotnet); the specification is the hub's `docs/prd/crm.md`.

Screens built (plan slices S0-S8): leads, My tasks, the timeline and activities, e-mail (composer, logged message, mail review), deals and the pipeline board, the CRM profile of a party, the six reports, and settings for pipelines, the five option lists, e-mail templates, mailboxes, rules and consent. How to use it: [`docs/using.md`](docs/using.md); how to change it (for agents too): [`docs/agents.md`](docs/agents.md). Hooking the CRM timeline and profile into the Parties pages needs a related-part seam in `@eolent/parties` first; until then an application places `CrmTimeline` and `CrmProfileSection` itself. Releasing: [`docs/releasing.md`](docs/releasing.md).

## Install

In the web project of an application made with `eolent new ... --web`, at the same version as the rest of Eolent (the kit and the backend `Eolent.Crm`):

```bash
npm install @eolent/crm@0.2.0-alpha.20      # use the version of your application's other @eolent/* packages
```

A prerelease is published under the dist-tag `next`, and `latest` may still show the placeholder `0.0.0-reserve.0`: always give the version. Then register the module as [`docs/using.md`](docs/using.md) says: `registry.register(crmModule())`, `catalog.register("crm", { ...crmMessages, ...crmLanguages })` and `CrmClientProvider`.

The plan for building the screens is [`docs/plans/r3-screens.md`](docs/plans/r3-screens.md).

| Version of `@eolent/crm` | Kit (`@eolent/*`)         | Backend (`Eolent.Crm`) |
| ------------------------ | ------------------------- | ---------------------- |
| `0.2.0-alpha.20`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.20`       |
| `0.2.0-alpha.19`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.19`       |
| `0.2.0-alpha.18`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.18`       |
| `0.2.0-alpha.17`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.17`       |
| `0.2.0-alpha.15`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.15`       |
| `0.2.0-alpha.14`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.14`       |

Licence: Apache-2.0.
