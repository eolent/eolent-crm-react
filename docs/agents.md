# Agent guide for @eolent/crm

For an AI agent (or a person) changing this repository or wiring the package into an application. Read [AGENTS.md](../AGENTS.md) and [using.md](using.md) first.

## Add or change a screen

1. **Start from the description.** The operation, its permission and its parameters are in `packages/crm/openapi/crm.v1.json` (and as types in `src/generated/schema.d.ts`). If the screen needs something it does not declare, change the backend first (`eolent-crm-dotnet`, regenerate its golden file, merge), then `pnpm api:refresh` here.
2. **Pick the kit part that already does it.** A list is `ListPage` (columns, `filterable`/`sortable` from `src/generated`, search, paging, export). A record is `RecordSection` (fields, actions with `ask`, `update`, `related` parts). A settings table with an add/edit dialog is `AdminPage` + `AdminForm` (`src/admin-page.tsx`); see `mail-settings.tsx` for four examples. A change goes through `useChange` (it sends the `Idempotency-Key`, maps refusals onto fields, reports the rest); an update sends `If-Match` through `ifMatch(record)`.
3. **Use `@eolent/ui` and `@eolent/shell` only.** No class, style or CSS import (a lint rule enforces it). Texts are `t("crm.…")` keys in `src/messages.ts`, in English and Czech; `src/keys.test.ts` fails on a key used but missing, and on one only in one language. Never put `{…}` in a text that is not a placeholder.
4. **Register it:** a route and a menu entry in `src/module.ts` with the permission of the operation, an export in `src/index.ts`, a bullet in `packages/crm/README.md` (a test fails without it) and a line in `CHANGELOG.md` under `Unreleased`.
5. **Test it** with Vitest and Testing Library: `Wrapper`, `fakeClient(answers)` (answers keyed `"GET /api/v1/crm/…"`, the calls are recorded) and `stubDialogs()` from `src/test-support.tsx`. Test the permission case (nothing offered without it) and one change that reaches the backend.
6. **Run** `pnpm typecheck && pnpm lint && pnpm format:check && pnpm api:check && pnpm test`, then `pnpm check:packages && pnpm check:consumer` before a release-related change.

## Rules that surprise

- Never log or put in a route a name, an address or a message text: routes hold ids only.
- A secret (a mailbox password) is typed in a password box, sent once, never shown again, never in a test's expected text.
- The ReviewBot of this repository reads the diff against `.reviewbot.yaml`; its findings so far were real (stale state after a partial save, a button that does nothing, a request with an incomplete form): fix them rather than argue.
- One pull request per slice of the plan; merge when CI and ReviewBot are green or neutral.

## Wire the package into an application (for a host agent)

1. `npm install @eolent/crm` plus the kit peer dependencies at the version range in its `package.json`.
2. Follow [using.md](using.md): `registry.register(crmModule())`, `catalog.register("crm", { ...crmMessages, ...crmLanguages })`, `CrmClientProvider`.
3. Give the signed-in people the `Crm.*` permissions they need; check the menu shows only what they may do.
4. To show the timeline on another module's record page, render `<CrmTimeline record={{ kind: "external", module: "…", entityType: "…", entityId: "…" }} />`.
5. Do not expect the CRM parts on the Parties pages until the related-part seam exists (see using.md).
