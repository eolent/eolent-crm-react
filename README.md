# eolent-crm-react

The React screens of the **CRM** add-on module of [Eolent](https://github.com/eolent/eolent): leads and deals, the record page with its timeline, the e-mail composer, pipeline settings and reports. One npm package, `@eolent/crm`. The backend is [eolent-crm-dotnet](https://github.com/eolent/eolent-crm-dotnet); the specification is the hub's `docs/prd/crm.md`.

Screens built (plan slices S0-S8): leads, My tasks, the timeline and activities, e-mail (composer, logged message, mail review), deals and the pipeline board, the CRM profile of a party, the six reports, and settings for pipelines, the five option lists, e-mail templates, mailboxes, rules and consent. How to use it: [`docs/using.md`](docs/using.md); how to change it (for agents too): [`docs/agents.md`](docs/agents.md). Hooking the CRM timeline and profile into the Parties pages needs a related-part seam in `@eolent/parties` first; until then an application places `CrmTimeline` and `CrmProfileSection` itself. Releasing: [`docs/releasing.md`](docs/releasing.md).

The plan for building the screens is [`docs/plans/r3-screens.md`](docs/plans/r3-screens.md).

| Version of `@eolent/crm` | Kit (`@eolent/*`)         | Backend (`Eolent.Crm`) |
| ------------------------ | ------------------------- | ---------------------- |
| `0.2.0-alpha.16`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.16`       |
| `0.2.0-alpha.15`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.15`       |
| `0.2.0-alpha.14`         | `>=0.2.0-alpha.13 <0.3.0` | `0.2.0-alpha.14`       |

Licence: Apache-2.0.
