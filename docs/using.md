# Using @eolent/crm in an application

The screens of the CRM module for an Eolent shell. The backend is [eolent-crm-dotnet](https://github.com/eolent/eolent-crm-dotnet); the specification is the hub's `docs/prd/crm.md`. It is released with the backend, with the same version (see [releasing.md](releasing.md)).

## Wire it

```tsx
import { CrmClientProvider, crmMessages, crmModule, createCrmClient } from "@eolent/crm";

registry.register(crmModule());
catalog.register("crm", { ...crmMessages, ...crmLanguages });

const crm = createCrmClient({ baseUrl, getToken: () => session.getToken() });
// <CrmClientProvider client={crm}> around the shell
```

The package has the kit (`@eolent/api-client`, `core`, `shell`, `ui`, version range in its `package.json`) as peer dependencies and `react` 19. It draws only with `@eolent/ui` and `@eolent/shell`, so a design system that implements the `@eolent/ui` contract restyles every screen.

## What it brings

| Route                  | Screen                                            | Permission to see it     |
| ---------------------- | ------------------------------------------------- | ------------------------ |
| `/leads`, `/leads/:id` | `LeadsPage`: list, new lead, record with workflow | `Crm.Leads.Read`         |
| `/tasks`               | `MyTasksPage`                                     | `Crm.Activities.Read`    |
| `/mail-review`, `/:id` | `MailReviewPage`: unmatched mail                  | `Crm.Activities.Create`  |
| `/deals`, `/deals/:id` | `OpportunitiesPage`                               | `Crm.Opportunities.Read` |
| `/board`               | `PipelineBoardPage`: open stages, a _Move_ button | `Crm.Opportunities.Read` |
| `/reports`             | `ReportsPage`: six reports (`?report=`)           | `Crm.Reports.Read`       |
| `/pipelines`, `/:id`   | `PipelinesPage` (settings)                        | `Crm.Opportunities.Read` |
| `/options`             | `OptionsPage`: the five option lists (settings)   | `Crm.Options.Manage`     |
| `/email-templates`     | `EmailTemplatesPage` (settings)                   | `Crm.Email.Send`         |
| `/mailboxes`           | `MailboxesPage` (settings)                        | `Crm.Mailboxes.Manage`   |
| `/rules`               | `RulesPage` (settings)                            | `Crm.Rules.Manage`       |
| `/consent`             | `ConsentPage`: consent and suppressed addresses   | `Crm.Consent.Read`       |

Menu entries go to the groups `sales` and `settings`; a person without the permission sees neither the entry nor the route, and the backend decides again on every call. Changes (create, edit, remove) need the permissions in each page's bullet in the [package README](../packages/crm/README.md).

## Parts for other record pages

- `CrmTimeline` takes a `record` (`{ kind: "lead" | "person" | "company" | "opportunity", id }`, or `{ kind: "external", module, entityType, entityId }` for a record of another module) and shows its timeline, newest first, with _Log an activity_. Without `Crm.Activities.Read` it renders nothing and reads nothing, so another module can add it without a hard dependency.
- `CrmProfileSection` (props `partyKind` and `partyId`) shows what the CRM knows about a person or company of Parties (owner, lifecycle stage, tags, score and why, the timeline). Nothing without `Crm.Profiles.Read`.
- `SendEmailButton`, `ActivityDialog` and `StageMove` are exported for the same reason.

### Left for R4: the Parties pages

`@eolent/parties` has no related-part seam yet (a `related` list its company and person pages take from the application), so the two parts above are **not** on the Parties pages. Until that exists in the Parties repository, an application puts `CrmTimeline` and `CrmProfileSection` on its own page for the party, or the Parties page is wrapped by the application. This repository does not build the seam; it is a change in `eolent-parties-react` (plan open question 1).

## Known limits

- **Owner by id.** A record's owner is typed as an id (a guid): the CRM API has no user lookup, and the kernel's user list needs `Identity.Users.Read`. The same for the owner filter of the reports. _My tasks_ assumes the signed-in subject is the user id and otherwise lists every open task.
- **Company and person by Parties id.** A new deal takes a company or person as an id: a picker for another module's records is not in the kit yet. An application that has the Parties list can show it next to the screen.
- **Rules as JSON.** `RulesPage` edits the condition and action of a rule as JSON (the shapes are in the operation description of `crmRulesCreate`); the page checks that it is JSON, the backend checks what it means.
- **Board.** Up to 300 deals are shown, open stages only; moving a deal is a button, not a drag, so it works by keyboard and screen reader.
- **Mailbox passwords** are typed in a password box and sent; they are never shown back.

## Types and the contract

`packages/crm/src/generated/` is generated from `packages/crm/openapi/crm.v1.json`, a copy of the backend's golden description. `pnpm api:refresh <path>` takes a new copy, `pnpm api:generate` regenerates, `pnpm api:check` fails when they differ. A screen that needs a parameter or a response the description does not declare is a backend change first (as eolent-crm-dotnet#28 and #29 were), never a cast.
