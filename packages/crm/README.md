# @eolent/crm

The screens of the CRM module of [Eolent](https://github.com/eolent/eolent): leads, deals, the timeline of a record, e-mail from a record, pipelines and reports. An add-on module, released together with the .NET module [eolent-crm-dotnet](https://github.com/eolent/eolent-crm-dotnet) and with the same version.

All screens of [the plan](https://github.com/eolent/eolent-crm-react/blob/main/docs/plans/r3-screens.md) are here; see [using it](https://github.com/eolent/eolent-crm-react/blob/main/docs/using.md) for wiring, permissions and the known limits.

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
- `EmailComposer` (function): The composer in a dialog: a one-to-one message to a lead or person, from a template or written by hand, sent for the signed-in person and logged on the record; warns about a suppressed address. Needs `Crm.Email.Send`.
- `SendEmailButton` (function): A _Send e-mail_ button that opens the composer for a recipient; shown with `Crm.Email.Send`.
- `EmailView` (function): One logged message in a dialog (direction, time, participants, subject, body); reads it only when opened.
- `MailReviewPage` (function): The review list of received messages that matched nobody: link one to a record or ignore it.
- `EmailMessageResponse` (type): A logged message as the API shows it.
- `Recipient` (type): Who a message is written to: a lead or a person, with the address when known.
- `OpportunitiesPage` (function): The deals: a filtered list (pipeline, stage, state, without a next step, search), a new deal, and the selected deal (`/deals/<id>`) with its facts, the move to another stage, the stage history and the timeline.
- `PipelineBoardPage` (function): The pipeline board: a column per open stage of the chosen pipeline with its deals, their count and value per currency; a deal moves with the button on its card.
- `StageMove` (function): The move of a deal to another stage in a dialog; asks for the lost reason for a lost stage, and offers a closed deal no move without `Crm.Opportunities.Reopen`.
- `useAmount` (function): Writes an amount with its currency for the culture of the person.
- `usePipelines` (function): The pipelines of the tenant with their stages, read once, with lookups by stage id.
- `OpportunityResponse` (type): A deal as the API shows it.
- `PipelineResponse` (type): A pipeline with its stages.
- `StageResponse` (type): One stage of a pipeline.
- `CrmProfileSection` (function): What the CRM knows about a person or company of Parties, as a part for that party's record page: owner, lifecycle stage and its changes, tags, score with its entries, and the timeline. Shows nothing without `Crm.Profiles.Read`; changes need `Crm.Profiles.Update`.
- `PartyKind` (type): `person` or `company`.
- `ProfileResponse` (type): The CRM's profile of a party as the API shows it.
- `PipelinesPage` (function): The pipelines and their stages: a new pipeline (with starter stages), rename, turn off, and add or edit a stage (kind, position, probability). Needs `Crm.Opportunities.Read`; changes need `Crm.Pipelines.Manage`.
- `OptionsPage` (function): The five option lists of the CRM (lead sources, lifecycle stages, disqualification and lost reasons, signal kinds): add a value, rename it, set its position, deactivate it. Changes need `Crm.Options.Manage`.
- `optionKinds` (const): The kinds of option list `OptionsPage` offers.
- `EmailTemplatesPage` (function): The e-mail templates by name and language, with the turned-off ones: add and change (subject and text with the fixed merge fields, purpose, on or off). Listing needs `Crm.Email.Send`; changes need `Crm.Email.Templates.Manage`.
- `MailboxesPage` (function): The mailboxes the CRM reads incoming mail from: add, change (server, port, user, folders, on or off; a new password is sent when typed and never shown), remove after a question. Needs `Crm.Mailboxes.Manage`.
- `RulesPage` (function): The rules in the order they run (score, assign, stage, nurture): add, rename, reorder, switch on or off, and the condition and action as JSON; a rule the module switched off shows why. Needs `Crm.Rules.Manage`.
- `ruleKinds` (const): The kinds of rule `RulesPage` creates.
- `ConsentPage` (function): The consent records of an address (record, withdraw) and the suppressed addresses (add, remove). Reading needs `Crm.Consent.Read`; changes `Crm.Consent.Manage`.
- `AdminPage` (function): The shape of the module's settings pages: a table, _Add_ and _Edit_ in a dialog, an optional _Remove_ after a question; for a host's own settings page that looks the same.
- `AdminForm` (function): The form inside an `AdminPage` dialog: validated fields, a password box when given, and the call run through `useChange`.
- `AdminColumn` (interface): A column of an `AdminPage` table.
- `AdminFormProps` (interface): What an `AdminPage` gives its form: the item (none for a new one), `onDone` and `onCancel`.
- `ReportsPage` (function): The six reports (pipeline, sales, conversion by source, activity, stale deals, lifecycle funnel) with the filters each takes (range, owner, pipeline, source); the report is kept in the address (`?report=`). Needs `Crm.Reports.Read`.
- `reportKinds` (const): The reports `ReportsPage` offers.
- `ReportKind` (type): One of them.
- `crmLanguages` (value): The other languages of the CRM screens, one lazy file each (German, Spanish, French, Italian, Brazilian Portuguese, Polish, Dutch, Slovak, Japanese, Simplified Chinese; machine drafts, unreviewed): register with `catalog.register("crm", { ...crmMessages, ...crmLanguages })` and the catalog loads a language when the person chooses it. Needs `@eolent/shell` 0.2.0-alpha.16 or later.
- `crmMessages` (const): The texts of the screens by culture (`en`, `cs`); every key starts with `crm.`. Register them with `createMessageCatalog().register("crm", { ...crmMessages, ...crmLanguages })`.

Source and documentation: https://github.com/eolent/eolent-crm-react. Licence: Apache-2.0.
