import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed, usePermission } from "@eolent/core/react";
import {
  ListPage,
  ProblemAlert,
  RecordLink,
  RecordSection,
  pageParameters,
  useCreateRequest,
  useCulture,
  useDate,
  useDateTime,
  useSearchState,
  useT,
} from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import { Badge, Button, Choice, Dialog, Spinner, Stack, Text } from "@eolent/ui";
import type { GridColumn } from "@eolent/ui";
import type { CrmPaths, CrmSortableProperties } from "./api.ts";
import { useClient } from "./client.tsx";
import { useOptions } from "./options.ts";
import { usePipelines } from "./pipelines.ts";
import { CrmTimeline } from "./timeline.tsx";

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;
/** An opportunity (a deal) as the API shows it. */
export type OpportunityResponse = JsonBody<CrmPaths["/api/v1/crm/opportunities/{opportunityId}"]["get"]>;

type OpportunitiesPath = "/api/v1/crm/opportunities";
const sortable: readonly CrmSortableProperties[OpportunitiesPath][] = ["createdAt"];
const filterable = ["pipeline", "stage", "state", "owner", "company", "person", "flagged"] as const;

const orNull = (value: string | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
};
const numberOrNull = (value: string | undefined): number | null => {
  const text = (value ?? "").trim();
  return text === "" ? null : Number(text);
};

/** An amount with its currency in the culture of the person (no conversion between currencies, PRD O6). */
export function useAmount(): (value: number | null, currency: string | null) => string {
  const culture = useCulture();
  return (value, currency) => {
    if (value === null) {
      return "";
    }
    try {
      return currency === null
        ? new Intl.NumberFormat(culture).format(value)
        : new Intl.NumberFormat(culture, { style: "currency", currency }).format(value);
    } catch {
      return `${String(value)} ${currency ?? ""}`.trim();
    }
  };
}

function useDealSpecs(): readonly FieldSpec[] {
  const t = useT();
  const sources = useOptions("lead-source");
  return [
    { name: "name", label: t("crm.field.name"), required: true, maxLength: 200 },
    { name: "value", label: t("crm.field.value"), type: "decimal" },
    { name: "currency", label: t("crm.field.currency"), help: t("crm.help.currency"), maxLength: 3 },
    { name: "expectedClose", label: t("crm.field.expectedClose"), type: "date" },
    {
      name: "probability",
      label: t("crm.field.probability"),
      type: "integer",
      help: t("crm.help.probability"),
    },
    { name: "source", label: t("crm.field.source"), type: "select", options: sources.choices },
    { name: "ownerId", label: t("crm.field.owner"), help: t("crm.help.owner"), format: "guid" },
    {
      name: "companyId",
      label: t("crm.field.company"),
      help: t("crm.help.party"),
      format: "guid",
      formOnly: true,
    },
    {
      name: "personId",
      label: t("crm.field.person"),
      help: t("crm.help.party"),
      format: "guid",
      formOnly: true,
    },
  ];
}

/** The deals: a filtered list, the form of a new deal, and the selected deal (`/deals/<id>`) with its stage, history and timeline. */
export function OpportunitiesPage(): ReactNode {
  const t = useT();
  const date = useDate();
  const client = useClient();
  const amount = useAmount();
  const pipelines = usePipelines();
  const [{ flagged }, setSearch] = useSearchState({ flagged: "" });
  const mayReadActivities = usePermission("Crm.Activities.Read");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  useCreateRequest(() => {
    setCreating(true);
  });
  const stageChoices = pipelines.pipelines.flatMap((pipeline) =>
    pipeline.stages.map((stage) => ({ value: stage.id, label: `${pipeline.name}: ${stage.name}` })),
  );
  const columns = useCallback(
    (open: (id: string) => void): readonly GridColumn<OpportunityResponse>[] => [
      {
        id: "name",
        header: t("crm.field.name"),
        hideable: false,
        cell: (deal) => (
          <RecordLink
            base="/deals"
            id={deal.id}
            variant="ghost"
            size="sm"
            onSelect={() => {
              open(deal.id);
            }}
          >
            {deal.name}
          </RecordLink>
        ),
      },
      {
        id: "pipeline",
        header: t("crm.field.pipeline"),
        filter: {
          kind: "select",
          options: pipelines.pipelines.map((pipeline) => ({ value: pipeline.id, label: pipeline.name })),
        },
        cell: (deal) => pipelines.pipelineName(deal.pipelineId),
        value: (deal) => deal.pipelineId,
        initiallyHidden: pipelines.pipelines.length < 2,
      },
      {
        id: "stage",
        header: t("crm.field.stage"),
        filter: { kind: "select", options: stageChoices },
        cell: (deal) => <Badge>{pipelines.stageName(deal.stageId)}</Badge>,
        value: (deal) => deal.stageId,
      },
      {
        id: "state",
        header: t("crm.field.state"),
        filter: {
          kind: "select",
          options: (["open", "won", "lost"] as const).map((state) => ({
            value: state,
            label: t(`crm.state.${state}`),
          })),
        },
        cell: (deal) => t(`crm.state.${stateOf(deal, pipelines.stage(deal.stageId)?.kind)}`),
        value: (deal) => stateOf(deal, pipelines.stage(deal.stageId)?.kind),
      },
      { id: "value", header: t("crm.field.value"), cell: (deal) => amount(deal.value, deal.currency) },
      {
        id: "expectedClose",
        header: t("crm.field.expectedClose"),
        cell: (deal) => (deal.expectedClose === null ? "" : date(deal.expectedClose)),
      },
      {
        id: "probability",
        header: t("crm.field.probability"),
        cell: (deal) => `${String(deal.probability)} %`,
      },
      ...(mayReadActivities
        ? [
            {
              id: "nextStepAt",
              header: t("crm.field.nextStep"),
              cell: (deal: OpportunityResponse) =>
                deal.flagged === true ? (
                  <Badge>{t("crm.deal.noNextStep")}</Badge>
                ) : deal.nextStepAt === null || deal.nextStepAt === undefined ? (
                  ""
                ) : (
                  date(deal.nextStepAt)
                ),
            },
          ]
        : []),
      {
        id: "createdAt",
        header: t("crm.field.createdAt"),
        sortable: true,
        cell: (deal) => date(deal.createdAt),
      },
    ],
    [t, date, amount, pipelines.pipelines, mayReadActivities],
  );
  return (
    <ListPage<OpportunityResponse, CrmSortableProperties[OpportunitiesPath], (typeof filterable)[number]>
      title={t("crm.deals.title")}
      description={t("crm.deals.description")}
      sortable={sortable}
      filterable={filterable}
      searchable
      searchLabel={t("crm.deals.search")}
      base="/deals"
      deps={[client, flagged, pipelines.loaded]}
      load={(query, signal) =>
        client.get("/api/v1/crm/opportunities", {
          query: { ...pageParameters(query, 25), ...(query.q === undefined ? {} : { q: query.q }) },
          sort: query.sort,
          filter: { ...query.filter, ...(flagged === "1" ? { flagged: "true" } : {}) },
          signal,
        })
      }
      columns={columns}
      getRowId={(deal) => deal.id}
      empty={{ none: t("crm.deals.none") }}
      toolbar={
        mayReadActivities ? (
          <Choice
            label={t("crm.deals.flagged")}
            checked={flagged === "1"}
            onChange={(event) => {
              setSearch({ flagged: event.target.checked ? "1" : "" });
            }}
          />
        ) : null
      }
      actions={
        <Allowed permission="Crm.Opportunities.Create">
          <Button
            onClick={() => {
              setCreating(true);
            }}
          >
            {t("crm.deals.new")}
          </Button>
        </Allowed>
      }
      detail={(id, close, page) => <DealDetail id={id} onChanged={page.reload} onClose={close} />}
      dialogs={(page) => (
        <Dialog
          open={creating}
          dismissible={!busy}
          title={t("crm.deals.new")}
          onClose={() => {
            setCreating(false);
          }}
        >
          <NewDeal
            onPending={setBusy}
            onCreated={(id) => {
              setCreating(false);
              page.setSelected(id);
              page.reload();
            }}
            onCancel={() => {
              setCreating(false);
            }}
          />
        </Dialog>
      )}
    />
  );
}

/** `open`, `won` or `lost`, from the kind of the deal's stage (the list's `state` filter says the same). */
function stateOf(deal: OpportunityResponse, kind: string | undefined): "open" | "won" | "lost" {
  if (kind === "won" || kind === "lost") {
    return kind;
  }
  return deal.closedAt === null ? "open" : deal.lostReason === null ? "won" : "lost";
}

function NewDeal(props: {
  readonly onPending: (pending: boolean) => void;
  readonly onCreated: (id: string) => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const specs = useDealSpecs();
  const pipelines = usePipelines();
  const validation = useValidation(specs);
  const [values, setValues] = useState<Values>({});
  const { onPending } = props;
  useEffect(() => {
    onPending(change.pending);
    return () => {
      onPending(false);
    };
  }, [change.pending, onPending]);
  const all = useMemo<readonly FieldSpec[]>(
    () => [
      ...specs,
      {
        name: "pipelineId",
        label: t("crm.field.pipeline"),
        help: t("crm.help.pipeline"),
        type: "select",
        options: pipelines.pipelines
          .filter((pipeline) => pipeline.active)
          .map((p) => ({ value: p.id, label: p.name })),
      },
    ],
    [specs, t, pipelines.pipelines],
  );
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check(values)) {
          return;
        }
        const value = numberOrNull(values.value);
        void change
          .run(
            (key) =>
              client.post("/api/v1/crm/opportunities", {
                body: {
                  name: orNull(values.name),
                  companyId: orNull(values.companyId),
                  personId: orNull(values.personId),
                  pipelineId: orNull(values.pipelineId),
                  stageId: null,
                  value,
                  currency: value === null ? null : (orNull(values.currency)?.toUpperCase() ?? null),
                  expectedClose: orNull(values.expectedClose),
                  probability: numberOrNull(values.probability),
                  ownerId: orNull(values.ownerId),
                  source: orNull(values.source),
                  contacts: null,
                  documents: null,
                },
                headers: { "Idempotency-Key": key },
              }),
            { create: true },
          )
          .then((deal) => {
            if (deal !== undefined) {
              props.onCreated(deal.id);
            }
          });
      }}
    >
      <Stack>
        <Text tone="muted">{t("crm.deals.newHelp")}</Text>
        <Fields
          prefix="new-deal"
          specs={all}
          values={values}
          errors={{ ...validation.errors, ...change.fields }}
          disabled={change.pending}
          onChange={(name, value) => {
            const next = { ...values, [name]: value };
            setValues(next);
            validation.edit(name, next);
          }}
        />
        {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        <FormActions>
          <Button variant="outline" disabled={change.pending} onClick={props.onCancel}>
            {t("crm.cancel")}
          </Button>
          <Button type="submit" disabled={change.pending}>
            {t("crm.create")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

/** The open deal (`/deals/<id>`): its facts, the move to another stage, the stage history and the timeline. */
function DealDetail(props: {
  readonly id: string;
  readonly onChanged: () => void;
  readonly onClose: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const specs = useDealSpecs();
  const pipelines = usePipelines();
  const amount = useAmount();
  return (
    <RecordSection<OpportunityResponse>
      key={props.id}
      load={(signal) =>
        client.get("/api/v1/crm/opportunities/{opportunityId}", { path: { opportunityId: props.id }, signal })
      }
      title={(deal) => (
        <>
          {deal.name} <Badge>{pipelines.stageName(deal.stageId)}</Badge>
        </>
      )}
      fields={[
        ...specs.filter((spec) => spec.formOnly !== true),
        { name: "companyId", label: t("crm.field.company"), readOnly: true },
        { name: "personId", label: t("crm.field.person"), readOnly: true },
        { name: "lostReason", label: t("crm.field.lostReason"), readOnly: true },
      ]}
      update={{
        permission: "Crm.Opportunities.Update",
        valuesOf: (deal) => ({
          name: deal.name,
          value: deal.value === null ? "" : String(deal.value),
          currency: deal.currency ?? "",
          expectedClose: deal.expectedClose ?? "",
          probability: String(deal.probability),
          source: deal.source,
          ownerId: deal.ownerId ?? "",
        }),
        save: (deal, changes) =>
          client.patch("/api/v1/crm/opportunities/{opportunityId}", {
            path: { opportunityId: deal.id },
            body: {
              ...changes,
              ...("value" in changes ? { value: numberOrNull(changes.value ?? "") } : {}),
              ...("probability" in changes ? { probability: numberOrNull(changes.probability ?? "") } : {}),
            },
            headers: { "If-Match": ifMatch(deal) },
          }),
      }}
      remove={{
        id: "erase",
        label: t("crm.action.erase"),
        permission: "Crm.Erase",
        ask: (deal) => ({
          title: t("crm.deal.erase.title", { name: deal.name }),
          detail: t("crm.deal.erase.detail"),
          confirmLabel: t("crm.action.erase"),
        }),
        success: t("crm.erase.done"),
        run: async (deal) => {
          await client.post("/api/v1/crm/opportunities/{opportunityId}/actions/erase", {
            path: { opportunityId: deal.id },
          });
          return true;
        },
      }}
      related={[
        {
          id: "stage",
          permission: "Crm.Opportunities.Read",
          render: (deal, changed) => <StageMove deal={deal} onChanged={changed} />,
        },
        {
          id: "amount",
          permission: "Crm.Opportunities.Read",
          render: (deal) => (
            <Text tone="muted">
              {t("crm.deal.weighted", { amount: amount(weighted(deal), deal.currency) })}
            </Text>
          ),
        },
        {
          id: "timeline",
          title: t("crm.timeline.title"),
          permission: "Crm.Activities.Read",
          render: (deal) => <CrmTimeline record={{ kind: "opportunity", id: deal.id }} />,
        },
        {
          id: "history",
          title: t("crm.deal.history"),
          permission: "Crm.Opportunities.Read",
          render: (deal) => <StageHistory id={deal.id} version={deal.version} />,
        },
      ]}
      onChanged={props.onChanged}
      onRemoved={props.onClose}
      onClose={props.onClose}
    />
  );
}

const weighted = (deal: OpportunityResponse): number | null =>
  deal.value === null ? null : (deal.value * deal.probability) / 100;

/** The move of a deal to another stage of its pipeline: a lost stage asks for its reason, and a deal that is won or lost can be reopened only by a person who holds `Crm.Opportunities.Reopen`. */
export function StageMove(props: {
  readonly deal: Pick<OpportunityResponse, "id" | "pipelineId" | "stageId" | "version">;
  readonly onChanged: () => void;
}): ReactNode {
  const t = useT();
  const pipelines = usePipelines();
  const [moving, setMoving] = useState(false);
  const mayReopen = usePermission("Crm.Opportunities.Reopen");
  const current = pipelines.stage(props.deal.stageId);
  const closed = current !== undefined && current.kind !== "open";
  return (
    <>
      <Allowed permission="Crm.Opportunities.Update">
        {closed && !mayReopen ? (
          <Text tone="muted">{t("crm.deal.closedNoReopen")}</Text>
        ) : (
          <Button
            variant="outline"
            onClick={() => {
              setMoving(true);
            }}
          >
            {closed ? t("crm.deal.reopen") : t("crm.deal.move")}
          </Button>
        )}
      </Allowed>
      <Dialog
        open={moving}
        title={closed ? t("crm.deal.reopen") : t("crm.deal.move")}
        onClose={() => {
          setMoving(false);
        }}
      >
        {moving ? (
          <StageForm
            deal={props.deal}
            onCancel={() => {
              setMoving(false);
            }}
            onDone={() => {
              setMoving(false);
              props.onChanged();
            }}
          />
        ) : null}
      </Dialog>
    </>
  );
}

function StageForm(props: {
  readonly deal: Pick<OpportunityResponse, "id" | "pipelineId" | "stageId" | "version">;
  readonly onCancel: () => void;
  readonly onDone: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const pipelines = usePipelines();
  const reasons = useOptions("lost-reason");
  const stages = (pipelines.pipelines.find((pipeline) => pipeline.id === props.deal.pipelineId)?.stages ?? [])
    .filter((stage) => stage.id !== props.deal.stageId)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const [values, setValues] = useState<Values>({});
  const target = stages.find((stage) => stage.id === values.stageId);
  const specs: readonly FieldSpec[] = [
    {
      name: "stageId",
      label: t("crm.field.stage"),
      type: "select",
      required: true,
      options: stages.map((stage) => ({ value: stage.id, label: stage.name })),
    },
    ...(target?.kind === "lost"
      ? ([
          {
            name: "lostReason",
            label: t("crm.field.lostReason"),
            type: "select",
            required: true,
            options: reasons.choices,
          },
        ] as const)
      : []),
  ];
  const validation = useValidation(specs);
  if (!pipelines.loaded) {
    return <Spinner label={t("crm.loading")} />;
  }
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check(values)) {
          return;
        }
        void change
          .run((key) =>
            client.post("/api/v1/crm/opportunities/{opportunityId}/actions/set-stage", {
              path: { opportunityId: props.deal.id },
              body: {
                stageId: values.stageId ?? null,
                lostReason: target?.kind === "lost" ? orNull(values.lostReason) : null,
              },
              headers: { "If-Match": ifMatch(props.deal), "Idempotency-Key": key },
            }),
          )
          .then((moved) => {
            if (moved !== undefined) {
              props.onDone();
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix="stage"
          specs={specs}
          values={values}
          errors={{ ...validation.errors, ...change.fields }}
          disabled={change.pending}
          onChange={(name, value) => {
            const next = { ...values, [name]: value };
            setValues(next);
            validation.edit(name, next);
          }}
        />
        {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        <FormActions>
          <Button variant="outline" disabled={change.pending} onClick={props.onCancel}>
            {t("crm.cancel")}
          </Button>
          <Button type="submit" disabled={change.pending}>
            {t("crm.deal.move")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

function StageHistory(props: { readonly id: string; readonly version: string }): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const pipelines = usePipelines();
  const amount = useAmount();
  const history = useResource(
    (signal) =>
      client.get("/api/v1/crm/opportunities/{opportunityId}/history", {
        path: { opportunityId: props.id },
        signal,
      }),
    [client, props.id, props.version],
  );
  if (history.result.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (history.result.state === "failed") {
    return <ProblemAlert problem={history.result.problem} onRetry={history.reload} />;
  }
  const items = history.result.value.items;
  if (items.length === 0) {
    return <Text tone="muted">{t("crm.history.none")}</Text>;
  }
  return (
    <ul>
      {items.map((item) => (
        <li key={`${item.changedAt}:${item.toStageId}`}>
          {t("crm.history.entry", {
            at: dateTime(item.changedAt),
            from: item.fromStageId === null ? "" : pipelines.stageName(item.fromStageId),
            to: pipelines.stageName(item.toStageId),
          })}
          {item.lostReason === null ? "" : ` (${item.lostReason})`}
          {item.value === null ? "" : ` · ${amount(item.value, item.currency)}`}
        </li>
      ))}
    </ul>
  );
}
