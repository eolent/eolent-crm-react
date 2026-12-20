# @eolent/crm

The screens of the CRM module of [Eolent](https://github.com/eolent/eolent): leads, deals, the timeline of a record, e-mail from a record, pipelines and reports. An add-on module, released together with the .NET module [eolent-crm-dotnet](https://github.com/eolent/eolent-crm-dotnet) and with the same version.

Under construction: this version has the typed client of the backend and the leads screens, the timeline and the activities; the other screens follow, in the slices of [the plan](https://github.com/eolent/eolent-crm-react/blob/main/docs/plans/r3-screens.md).

## API

### `@eolent/crm`

- `createCrmClient` (function): Creates the client of a backend with the CRM module; the options are those of `createClient` of `@eolent/api-client`.
- `CrmClient` (type): The client of a backend with the CRM module.
- `CrmComponents` (type): The schemas of the module's OpenAPI description.
- `CrmFilterableProperties` (type): The properties each list operation can be filtered by.
- `CrmSortableProperties` (type): The properties each list operation can be sorted by.
- `CrmOperations` (type): The operations of the description.
- `CrmPaths` (type): The paths of the description.
- `MissingClientError` (class): Thrown when a screen of the module is used without its client.
- `CrmClientProvider` (function): Gives the screens of the module the client of the backend.
- `useClient` (function): The client of the nearest provider.
- `crmModule` (function): The frontend module of the CRM: its routes, menu entries and create entries with the permissions `Crm.*`; register it with `registry.register(crmModule())`.
- `LeadsPage` (function): The leads: a filtered list (status, source, unassigned, search), the form of a new lead, and the selected lead (`/leads/<id>`) with its status moves, disqualify, convert, merge, erasure, tags, score and status history.
- `LeadResponse` (type): A lead as the API shows it.
- `MyTasksPage` (function): My tasks: the open tasks of the signed-in person (of everyone when the person's id is not a guid), soonest first; a task opens to be marked done, reopened or deleted.
- `CrmTimeline` (function): The timeline of a record, newest first, for any record (a lead, person, company or deal, or a record of another module by `module`, `entityType` and `entityId`); with _Log an activity_. Shows nothing without `Crm.Activities.Read`.
- `ActivityDialog` (function): The dialog that logs a call, meeting, task or note on a record.
- `ActivityView` (function): One activity in a dialog: its facts, _Mark done_ or _Reopen_ for a task, and _Delete_.
- `activityKinds` (const): The kinds of activity a person writes by hand.
- `ActivityResponse` (type): An activity as the API shows it.
- `RecordRef` (type): A record a timeline or activity belongs to.
- `TimelineItem` (type): One entry of a timeline.
- `crmMessages` (const): The texts of the screens by culture (`en`, `cs`); every key starts with `crm.`. Register them with `createMessageCatalog().register("crm", crmMessages)`.

Source and documentation: https://github.com/eolent/eolent-crm-react. Licence: Apache-2.0.
