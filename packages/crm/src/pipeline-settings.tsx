import { useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed } from "@eolent/core/react";
import { ListPage, ProblemAlert, RecordLink, RecordSection, useCreateRequest, useT } from "@eolent/shell";
import { useChange } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import { Badge, Button, Dialog, Inline, Stack, Text } from "@eolent/ui";
import type { GridColumn } from "@eolent/ui";
import { useClient } from "./client.tsx";
import type { PipelineResponse, StageResponse } from "./pipelines.ts";

const stageKinds = ["open", "won", "lost"] as const;

const orNull = (value: string | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
};
const numberOrNull = (value: string | undefined): number | null => {
  const text = (value ?? "").trim();
  return text === "" ? null : Number(text);
};

/** The pipelines of the tenant and their stages (`Crm.Pipelines.Manage` changes them): a pipeline is renamed or turned off, never deleted (a turned-off pipeline stays on this list, marked, and can be turned on again); its stages are renamed, given a probability and a position, or added at the end. */
export function PipelinesPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const [creating, setCreating] = useState(false);
  useCreateRequest(() => {
    setCreating(true);
  });
  const columns = (open: (id: string) => void): readonly GridColumn<PipelineResponse>[] => [
    {
      id: "name",
      header: t("crm.field.name"),
      hideable: false,
      cell: (pipeline) => (
        <RecordLink
          base="/pipelines"
          id={pipeline.id}
          variant="ghost"
          size="sm"
          onSelect={() => {
            open(pipeline.id);
          }}
        >
          {pipeline.name}
        </RecordLink>
      ),
    },
    {
      id: "stages",
      header: t("crm.pipelines.stages"),
      cell: (pipeline) => pipeline.stages.map((stage) => stage.name).join(" → "),
    },
    {
      id: "active",
      header: t("crm.field.state"),
      cell: (pipeline) => <Badge>{t(pipeline.active ? "crm.state.active" : "crm.state.inactive")}</Badge>,
    },
  ];
  return (
    <ListPage<PipelineResponse, never, never>
      title={t("crm.pipelines.title")}
      description={t("crm.pipelines.description")}
      sortable={[]}
      filterable={[]}
      base="/pipelines"
      deps={[client]}
      load={async (_query, signal) => {
        const read = await client.get("/api/v1/crm/pipelines", { query: { includeInactive: true }, signal });
        return { items: read.items, nextCursor: null };
      }}
      columns={columns}
      getRowId={(pipeline) => pipeline.id}
      empty={{ none: t("crm.pipelines.none") }}
      exportable={false}
      actions={
        <Allowed permission="Crm.Pipelines.Manage">
          <Button
            onClick={() => {
              setCreating(true);
            }}
          >
            {t("crm.pipelines.new")}
          </Button>
        </Allowed>
      }
      detail={(id, close, page) => <PipelineDetail id={id} onChanged={page.reload} onClose={close} />}
      dialogs={(page) => (
        <Dialog
          open={creating}
          title={t("crm.pipelines.new")}
          onClose={() => {
            setCreating(false);
          }}
        >
          {creating ? (
            <NewPipeline
              onCreated={(id) => {
                setCreating(false);
                page.setSelected(id);
                page.reload();
              }}
              onCancel={() => {
                setCreating(false);
              }}
            />
          ) : null}
        </Dialog>
      )}
    />
  );
}

function NewPipeline(props: {
  readonly onCreated: (id: string) => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const specs: readonly FieldSpec[] = [
    { name: "name", label: t("crm.field.name"), required: true, maxLength: 100 },
  ];
  const validation = useValidation(specs);
  const [values, setValues] = useState<Values>({});
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check(values)) {
          return;
        }
        void change
          .run(
            (key) =>
              client.post("/api/v1/crm/pipelines", {
                body: {
                  name: orNull(values.name),
                  // A pipeline needs an open, a won and a lost stage; more are added on its page.
                  stages: [
                    { name: t("crm.pipelines.starter.open"), kind: "open", probability: 10 },
                    { name: t("crm.pipelines.starter.won"), kind: "won", probability: 100 },
                    { name: t("crm.pipelines.starter.lost"), kind: "lost", probability: 0 },
                  ],
                },
                headers: { "Idempotency-Key": key },
              }),
            { create: true },
          )
          .then((pipeline) => {
            if (pipeline !== undefined) {
              props.onCreated(pipeline.id);
            }
          });
      }}
    >
      <Stack>
        <Text tone="muted">{t("crm.pipelines.newHelp")}</Text>
        <Fields
          prefix="new-pipeline"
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
            {t("crm.create")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

function PipelineDetail(props: {
  readonly id: string;
  readonly onChanged: () => void;
  readonly onClose: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  return (
    <RecordSection<PipelineResponse>
      key={props.id}
      load={async (signal) => {
        const read = await client.get("/api/v1/crm/pipelines", { query: { includeInactive: true }, signal });
        const found = read.items.find((pipeline) => pipeline.id === props.id);
        if (found === undefined) {
          throw new Error("The pipeline is gone.");
        }
        return found;
      }}
      title={(pipeline) => pipeline.name}
      fields={[{ name: "name", label: t("crm.field.name"), required: true, maxLength: 100 }]}
      actions={[
        {
          id: "toggle",
          label: t("crm.pipelines.turnOff"),
          permission: "Crm.Pipelines.Manage",
          shown: (pipeline) => pipeline.active,
          ask: (pipeline) => ({
            title: t("crm.pipelines.turnOffTitle", { name: pipeline.name }),
            detail: t("crm.pipelines.turnOffDetail"),
            confirmLabel: t("crm.pipelines.turnOff"),
          }),
          success: null,
          run: (pipeline, key) =>
            client.patch("/api/v1/crm/pipelines/{pipelineId}", {
              path: { pipelineId: pipeline.id },
              body: { name: null, active: false },
              headers: { "If-Match": ifMatch(pipeline), "Idempotency-Key": key },
            }),
        },
        {
          id: "turnOn",
          label: t("crm.pipelines.turnOn"),
          permission: "Crm.Pipelines.Manage",
          shown: (pipeline) => !pipeline.active,
          success: null,
          run: (pipeline, key) =>
            client.patch("/api/v1/crm/pipelines/{pipelineId}", {
              path: { pipelineId: pipeline.id },
              body: { name: null, active: true },
              headers: { "If-Match": ifMatch(pipeline), "Idempotency-Key": key },
            }),
        },
      ]}
      update={{
        permission: "Crm.Pipelines.Manage",
        save: (pipeline, changes) =>
          client.patch("/api/v1/crm/pipelines/{pipelineId}", {
            path: { pipelineId: pipeline.id },
            body: changes,
            headers: { "If-Match": ifMatch(pipeline) },
          }),
      }}
      related={[
        {
          id: "stages",
          title: t("crm.pipelines.stages"),
          permission: "Crm.Opportunities.Read",
          render: (pipeline, changed) => <Stages pipeline={pipeline} onChanged={changed} />,
        },
      ]}
      onChanged={props.onChanged}
      onClose={props.onClose}
    />
  );
}

function Stages(props: { readonly pipeline: PipelineResponse; readonly onChanged: () => void }): ReactNode {
  const t = useT();
  const [editing, setEditing] = useState<StageResponse | undefined>(undefined);
  const [adding, setAdding] = useState(false);
  const stages = props.pipeline.stages.slice().sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <Stack>
      <ol>
        {stages.map((stage) => (
          <li key={stage.id}>
            <Inline>
              <Text>{stage.name}</Text>
              <Badge>{t(`crm.stage.kind.${stage.kind}`)}</Badge>
              <Text tone="muted">{String(stage.probability)} %</Text>
              <Allowed permission="Crm.Pipelines.Manage">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t("crm.stage.edit", { name: stage.name })}
                  onClick={() => {
                    setEditing(stage);
                  }}
                >
                  {t("crm.stage.editButton")}
                </Button>
              </Allowed>
            </Inline>
          </li>
        ))}
      </ol>
      <Allowed permission="Crm.Pipelines.Manage">
        <Inline>
          <Button
            variant="outline"
            onClick={() => {
              setAdding(true);
            }}
          >
            {t("crm.stage.add")}
          </Button>
        </Inline>
      </Allowed>
      <Dialog
        open={editing !== undefined}
        title={t("crm.stage.editTitle")}
        onClose={() => {
          setEditing(undefined);
        }}
      >
        {editing === undefined ? null : (
          <StageForm
            key={editing.id}
            stage={editing}
            pipelineId={props.pipeline.id}
            onCancel={() => {
              setEditing(undefined);
            }}
            onDone={() => {
              setEditing(undefined);
              props.onChanged();
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={adding}
        title={t("crm.stage.add")}
        onClose={() => {
          setAdding(false);
        }}
      >
        {adding ? (
          <StageForm
            pipelineId={props.pipeline.id}
            onCancel={() => {
              setAdding(false);
            }}
            onDone={() => {
              setAdding(false);
              props.onChanged();
            }}
          />
        ) : null}
      </Dialog>
    </Stack>
  );
}

function StageForm(props: {
  readonly stage?: StageResponse;
  readonly pipelineId: string;
  readonly onCancel: () => void;
  readonly onDone: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const { stage } = props;
  const specs: readonly FieldSpec[] = [
    { name: "name", label: t("crm.field.name"), required: true, maxLength: 100 },
    {
      name: "kind",
      label: t("crm.stage.kind"),
      type: "select",
      required: true,
      help: t("crm.stage.kindHelp"),
      options: stageKinds.map((kind) => ({ value: kind, label: t(`crm.stage.kind.${kind}`) })),
    },
    { name: "probability", label: t("crm.field.probability"), type: "integer" },
    ...(stage === undefined
      ? []
      : ([{ name: "sortOrder", label: t("crm.stage.position"), type: "integer" }] as const)),
  ];
  const validation = useValidation(specs);
  const [values, setValues] = useState<Values>(
    stage === undefined
      ? { kind: "open" }
      : {
          name: stage.name,
          kind: stage.kind,
          probability: String(stage.probability),
          sortOrder: String(stage.sortOrder),
        },
  );
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check(values)) {
          return;
        }
        const call =
          stage === undefined
            ? (key: string) =>
                client.post("/api/v1/crm/pipelines/{pipelineId}/stages", {
                  path: { pipelineId: props.pipelineId },
                  body: {
                    name: orNull(values.name),
                    kind: orNull(values.kind),
                    probability: numberOrNull(values.probability),
                  },
                  headers: { "Idempotency-Key": key },
                })
            : (key: string) =>
                client.patch("/api/v1/crm/pipeline-stages/{stageId}", {
                  path: { stageId: stage.id },
                  body: {
                    name: orNull(values.name),
                    kind: orNull(values.kind),
                    probability: numberOrNull(values.probability),
                    sortOrder: numberOrNull(values.sortOrder),
                  },
                  headers: { "If-Match": ifMatch(stage), "Idempotency-Key": key },
                });
        void change.run(call, { create: stage === undefined }).then((done) => {
          if (done !== undefined) {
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
            {t("crm.save")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}
