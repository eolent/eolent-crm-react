# Plan: the CRM screens (step R3 of the CRM plan)

Status: proposed 2026-12-20. David asked for step R3 of `CRM-PLAN.md` (strategy repository): the React screens of the CRM add-on. The backend (`eolent-crm-dotnet`, step R2) is code-complete. This plan is reviewed and merged before any screen is written (working rule: plans are Markdown documents in a pull request).

Sources: `CRM-PLAN.md` is in the private `eolent/strategy` repository; `docs/prd/crm.md` (sections A5, I3, K3, E8 are cited) and `docs/erd/crm.md` are in the hub `eolent/eolent`; `openapi/crm.v1.json` and `docs/before-release.md` are in `eolent/eolent-crm-dotnet`.

## Goal

A salesperson, a team lead and a tenant administrator can run the CRM of the PRD (`docs/prd/crm.md` in the hub, section 8) in the browser: work leads and deals from lists and a board, open a record and see its timeline, log an activity, write an e-mail from the record, set pipelines and rules, and read the reports. Another module can put the CRM timeline on its own record pages.

## What exists

- **Backend.** `eolent-crm-dotnet` with its golden description `openapi/crm.v1.json` (about 60 operations, all under `/api/v1/crm/`), version `0.2.0-alpha.13`. It builds the kernel from source until David releases it (`docs/before-release.md` there).
- **Kit.** `@eolent/api-client`, `core`, `shell` and `ui` are released on npm up to `0.2.0-alpha.13`, the same version number as the backend (the backend builds its kernel from source until the kernel release, which does not affect this package: it talks to the backend only through the HTTP description), with `ListPage`, `RecordSection`, `DataGrid`, `useChange`, `useResource`, the forms and the design-system seam. So this repository depends on **released kit packages** and needs no `kit-from-source` step; a nightly check against the kit's `main` (as in `eolent-payments-react`) catches a kit change early.
- **Models.** `eolent-payments-react` (repository layout, generated types from the golden file, scripts, CI, release gate) and the platform screens in `eolent-react` (`identity` roles and users are the examples of `ListPage` + `RecordSection`). No add-on uses `ListPage` or `RecordSection` yet; the CRM is the first.

## Decisions

1. **One package, `@eolent/crm`**, in a pnpm workspace like the other add-on repositories. It exports `crmModule()` (routes, menu, create entries, permissions of the backend manifest `Crm.*`), `createCrmClient`, `CrmClientProvider`, `crmMessages` (English and Czech) and the page and part components.
2. **Types come from the backend's golden file**, copied to `packages/crm/openapi/crm.v1.json` and generated into `src/generated/` (never edited), with `pnpm api:refresh <path>` to take a newer copy from a checkout of `eolent-crm-dotnet` at the release of the same version. The drift check compares the generated files with this copy (a hand edit of either fails CI); that the copy equals the backend's file is checked at each release by running the refresh, as `docs/releasing.md` says.
3. **The kit does the layout.** Lists are `ListPage` (sort, filter, search, paging and Excel export come with it: PRD I3 needs nothing of ours; custom filters such as "unassigned" are open question 2), the open record is `RecordSection`, forms use `@eolent/shell/forms`, changes use `useChange` (`If-Match`, `Idempotency-Key`, `412` handling). The screens draw only with `@eolent/ui` and `@eolent/shell`: no class, style or styling import. A gap in the kit becomes a kit pull request with a note, not a workaround here.
4. **The board** is columns of cards per stage of one pipeline. A card moves with a **button or a menu** ("Move to ..."), never by drag only, so the board works with a keyboard and a screen reader; drag and drop is a later addition if the kit's design system gets it. A move to a `lost` stage asks for the lost reason first; reopening is shown only with `Crm.Opportunities.Reopen`.
5. **The timeline is one part, used everywhere.** `CrmTimeline` takes a record (`lead`, `person`, `company`, `opportunity`, or `module` + `entityType` + `entityId`) and shows the items of `GET /api/v1/crm/timeline` newest first with _Load more_, the permission rules of PRD A5 following from what the backend returns (an e-mail without subject, a signal without data). It is exported, so another module (Helpdesk, the hosting console) adds it to its own record page; with the `Crm.Activities.Read` permission missing it renders nothing and loads nothing (the dependency is optional, PRD K3). The profile of a party (owner, lifecycle stage, tags, score and why) is a second exported part, `CrmProfileSection`. Hooking either into the Parties company and person pages needs a related-part seam in `@eolent/parties`, which does not exist; that is a change in that repository, listed under "left for R4".
6. **Nothing personal outside the screen.** Addresses, subjects, bodies and signal data are shown, never put in a route, a query string beyond the list's own search, a toast, a log or an error message the screens write. Logged mail is read only through the opening operation of the backend, on demand, never prefetched for a whole timeline.
7. **Translations** in English and Czech, checked to have the same keys (a test), registered through `crmMessages`; error texts are the backend's `detail`.
8. **Not in this repository:** import (the PRD says the kit's import component comes later: the two-step API has no screen yet, noted in R4), calendar and mailbox sync (E8), `crm-pro` screens, and the Kotlin counterpart (no change here: the Kotlin backend will serve the same description).

## Slices

One pull request per slice, each with tests (Vitest, jsdom), a `CHANGELOG.md` entry and README bullets for every export.

| #      | Content                                                                                                                                                                                                                                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **S0** | Repository: pnpm workspace, `@eolent/crm` package, the golden file and generated types, client and provider, messages, CI (typecheck, lint, format, generated check, tests, licence scan, package check, consumer smoke), nightly check against the kit's `main`, `docs/before-release.md`, `docs/releasing.md`.                     |
| **S1** | The module registration `crmModule()` (routes, menu, permissions) grows with each slice, starting here. Leads: list (`ListPage`: status, source, owner, unassigned, score, search), new lead, the lead record (`RecordSection`: fields, change status, disqualify with reason, score and why, tags, history), convert, merge, erase. |
| **S2** | `CrmTimeline`, the activity dialog (call, meeting, task, note; links; attendees), mark done and reopen, delete, and the **My tasks** list; the timeline on the lead record.                                                                                                                                                          |
| **S3** | E-mail: composer from a record (recipients, template, merge-field preview, warning for a suppressed address), the logged message view, threads, the **review list** of unmatched mail (link, ignore).                                                                                                                                |
| **S4** | Opportunities: list with the flagged filter, new deal, the deal record (stages and their history, contacts, related documents, lost reason, reopen, erase), the **pipeline board**.                                                                                                                                                  |
| **S5** | Profiles: `CrmProfileSection` (owner, lifecycle stage and its changes, tags, score), exported with the timeline for other modules.                                                                                                                                                                                                   |
| **S6** | Settings: pipelines and stages, the five option lists, rules (all four kinds), e-mail templates, mailboxes, consent and the suppression list.                                                                                                                                                                                        |
| **S7** | Reports: pipeline, conversion by source, sales figures, activity, stale deals, lifecycle funnel, with the date range and the filters each report accepts (the backend refuses the others, so the page shows only those).                                                                                                             |
| **S8** | Documentation for R4: the README as API reference, the consumer smoke test with a host that registers the module, the agent guide for the screens, the list of what the release (R4) switches.                                                                                                                                       |

Status: S0 to S8 are built (S6 in three pull requests, S6c using the backend parameters declared by eolent-crm-dotnet#28; S7 needed the typed report responses of #29). A slice that finds the backend lacking something stops and says so (a backend pull request with its own note) rather than working around it.

## Release

Nothing is published from here. `docs/before-release.md` lists what the release switches: the version and the kit peer range, the public repository and its protection, the `release` environment, the catalog entry in the hub. The kit is already released, so it has no "from source" item; the kernel from-source state belongs to the backend repository.

## Risks

- **The first add-on on `ListPage` and `RecordSection`** may meet a kit gap (a row action, a custom filter such as "unassigned", a related part that needs a dialog). The answer is a kit change, small and separate.
- **Size.** About sixty operations. Slices split by screen, not by layer; S6 may split into two (pipelines and options, then the rest) if it runs long.
- **Personal data in tests and fixtures.** All sample names, addresses and companies are invented and use reserved example domains.

## Open questions

1. Does Parties accept a related part from another add-on on its company and person pages (a `related` list on its screens, given by the application)? Needed for R4; asked of the Parties repository, not decided here.
2. Does the kit's `ListPage` offer a toolbar filter that the backend's `filter[...]` list does not declare (for example "unassigned" as `filter[ownerId]=null`)? S1 finds out; if not, a kit note.
