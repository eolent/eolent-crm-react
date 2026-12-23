# AGENTS.md

Guidance for AI coding agents (and humans) working in this repository.

## What this repository is

The React implementation of the **CRM** add-on module of Eolent (hub [ADR 0013](https://github.com/eolent/eolent/blob/main/docs/adr/0013-add-on-modules.md)): one npm package, `@eolent/crm`. The specification is the hub's `docs/prd/crm.md`; the backend is [eolent-crm-dotnet](https://github.com/eolent/eolent-crm-dotnet). The kit the screens are built on (`@eolent/api-client`, `core`, `shell`, `ui`) is [eolent-react](https://github.com/eolent/eolent-react). The work is planned in [`docs/plans/r3-screens.md`](docs/plans/r3-screens.md): read it first. Using the package: [`docs/using.md`](docs/using.md); changing it: [`docs/agents.md`](docs/agents.md).

## Rules

1. TypeScript strict. No `any`, `@ts-ignore` or eslint-disable to make a check pass.
2. Package versions are exact, `pnpm-lock.yaml` is committed. The kit is a peer dependency.
3. A new runtime dependency must be permissive (ADR 0005).
4. The screens draw only with `@eolent/ui` and `@eolent/shell`: no class, style or styling import.
5. Sign off every commit (`git commit -s`).
6. Never put a secret, personal data, a private name or a machine path in the repository; sample data is invented.
7. A change to the package has an entry under `Unreleased` in its `CHANGELOG.md`, and every export has a bullet in the package README.
