# @eolent/crm

## Unreleased

## 0.2.0-alpha.20

**Upgrade from `0.2.0-alpha.19`:** raise `@eolent/crm` to `0.2.0-alpha.20`, and use it with the backend `Eolent.Crm` `0.2.0-alpha.20`. The package is built and tested against the kit `0.2.0-alpha.20` (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024); the peer ranges are unchanged.

- Released with the kit at the kit's version; the exports are unchanged.
- Already merged to the main branch since `0.2.0-alpha.19` and so part of this release: the header row of the reports, options and admin tables is now a `thead` of `th` cells (it used the kit's `TableHead` as the `thead` and `TableHeader` as the cell, so a page logged `tr cannot be a child of thead` and a hydration error); tests check the table structure of the reports, options and e-mail template tables (#25).
- The lock file follows the kit's `0.2.0-alpha.20`; no other package in it changed.

## 0.2.0-alpha.19

**Upgrade from `0.2.0-alpha.18`:** raise `@eolent/crm` to `0.2.0-alpha.19`, and use it with the backend `Eolent.Crm` `0.2.0-alpha.19`. The package is built and tested against the kit `0.2.0-alpha.19` (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024); the peer ranges are unchanged.

- Released with every kit release at the kit's version; no change to the screens or the exports in this release.
- The lock file follows the kit's `0.2.0-alpha.19`; no other package in it changed.

## 0.2.0-alpha.18

**Upgrade from `0.2.0-alpha.17`:** raise `@eolent/crm` to `0.2.0-alpha.18`, and use it with the backend `Eolent.Crm` `0.2.0-alpha.18`. The package is built and tested against the kit `0.2.0-alpha.18` (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024); the peer ranges are as listed under Changed below.

### Added

- The screens in German, Spanish, French, Italian, Brazilian Portuguese, Polish, Dutch, Slovak, Japanese and Simplified Chinese: lazy files exported as `crmLanguages`, machine drafts that are unreviewed. Register `{ ...crmMessages, ...crmLanguages }` and the catalog loads a language when the person chooses it.

### Changed

- **Breaking:** the peer range of `@eolent/shell` is now `>=0.2.0-alpha.16 <0.3.0`: the first release with the language picker and lazy languages. **Breaking for applications on the kit `0.2.0-alpha.13` to `0.2.0-alpha.15`:** raise the kit to `0.2.0-alpha.16` or later first (this version needs it to install).

### Other changes

- Release workflow: an alpha goes to the npm dist-tag `latest` while no stable version of the package exists, as the kit's workflow does (a placeholder such as `0.0.0-reserve.0` is not stable).
- README: an Install section that names the exact version (`npm view` can answer a placeholder while no stable version exists).

## 0.2.0-alpha.17

**Upgrade from `0.2.0-alpha.15`:** install `@eolent/crm` `0.2.0-alpha.17` with the backend `Eolent.Crm` `0.2.0-alpha.17`, built and tested against the kit `0.2.0-alpha.17` (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`); the peer range stays `>=0.2.0-alpha.13 <0.3.0`. The API description did not change, so the generated types are the same.

- Released with every kernel release at the kernel's version (hub ADR 0024); the package itself did not change, it is raised to the kernel's `0.2.0-alpha.17`.

## 0.2.0-alpha.15

**Upgrade from `0.2.0-alpha.14`:** install `@eolent/crm` `0.2.0-alpha.15` with the backend `Eolent.Crm` `0.2.0-alpha.15`, built and tested against the kit `0.2.0-alpha.15` (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`); the peer range stays `>=0.2.0-alpha.13 <0.3.0`. The backend still needs the `files` module: the host must install `FilesModule` before `CrmModule`. The API description did not change, so the generated types are the same.

- Released with every kernel release at the kernel's version (hub ADR 0024); the package itself did not change.

## 0.2.0-alpha.14

First release of `@eolent/crm` from this repository (`0.1.0-alpha.1` was published from eolent-react): everything below was built before it and is released now, with the backend `Eolent.Crm` `0.2.0-alpha.14`, as one version for all of Eolent (hub ADR 0024). Built and tested against the kit `0.2.0-alpha.14` (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`); the peer range is `>=0.2.0-alpha.13 <0.3.0`. Use it with the backend `0.2.0-alpha.14`, which needs the `files` module installed before `CrmModule`.

### Changed

- The copy of the description and the generated types are taken again from the golden file of `Eolent.Crm` `0.2.0-alpha.14`: a timeline entry now carries the optional `module`, `sourceKind` and `link` fields (entries written by other modules, PRD K1, M4); no screen changed.

### Added

- The package, with the typed client of the backend module (`createCrmClient`), generated from the golden OpenAPI description of eolent-crm-dotnet, and the messages of the screens (`crmMessages`, English and Czech).
- The leads screens (`LeadsPage`, `crmModule`): the list with status, source and unassigned filters and search, a new lead, the lead record with edit, moves between statuses, disqualify with a reason, convert (person, company and deal), merge, erasure, tags, score with its entries, and the status history. Removing a tag is not offered yet: the backend description does not declare the `label` parameter of that operation.
- The timeline and the activities: `CrmTimeline` (the timeline of any record, for other modules too), the activity dialog (call, meeting, task, note), an activity opened to mark a task done, reopen it or delete it, and **My tasks** (`MyTasksPage`, route `/tasks`). The timeline is on the lead record.
- E-mail: the composer (`EmailComposer`, `SendEmailButton`; from a template or by hand; warns about a suppressed address), the logged message view (`EmailView`) and the review list of unmatched mail (`MailReviewPage`, route `/mail-review`). _Send e-mail_ is on the lead record. A timeline entry of a logged e-mail does not open the message yet: the activity of the backend does not carry the id of its message.
- Deals: the list (`OpportunitiesPage`: pipeline, stage and state filters, without a next step, search), a new deal, the deal record with edit, the move to another stage (`StageMove`, with the lost reason and the reopen permission), weighted value, stage history, timeline and erasure; and the pipeline board (`PipelineBoardPage`, route `/board`). A company or person is given by its Parties id until the kit has a record picker for another module's records.
- `CrmProfileSection`: the profile of a person or company (owner, lifecycle stage and its changes, tags, score and the timeline) as a part another record page can show. Hooking it into the Parties pages needs a related-part seam in `@eolent/parties` (plan open question 1).
- Settings: `PipelinesPage` (pipelines with their stages: new, rename, turn off, add and edit a stage) and `OptionsPage` (the five option lists: add, rename, reorder, deactivate), in the _settings_ menu group. A deactivated option value or pipeline cannot be turned on again yet: the backend description does not declare `includeInactive` on the list operations.
- Mail and rules settings: `EmailTemplatesPage`, `MailboxesPage` (the password is typed in a password box and never shown back), `RulesPage` (condition and action as JSON) and `ConsentPage` (consent records of an address, suppressed addresses), in the _settings_ group. The pages share `AdminPage` and `AdminForm`.
- Reports: `ReportsPage` with the six reports of the backend and their filters. The owner is entered as an id until the backend has a user lookup.
