import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed } from "@eolent/core/react";
import {
  ListPage,
  ProblemAlert,
  RecordLink,
  RecordSection,
  pageParameters,
  useCreateRequest,
  useDate,
  useDateTime,
  useSearchState,
  useT,
} from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import { Badge, Button, Choice, Dialog, Inline, Input, Spinner, Stack, Text } from "@eolent/ui";
import type { GridColumn } from "@eolent/ui";
import type { CrmSortableProperties } from "./api.ts";
import { useClient } from "./client.tsx";
import { useOptions } from "./options.ts";
import { RecordTags } from "./tags.tsx";
import { SendEmailButton } from "./email.tsx";
import { CrmTimeline } from "./timeline.tsx";
import { isFinal, leadStatuses } from "./types.ts";
import type { LeadResponse } from "./types.ts";

type LeadsPath = "/api/v1/crm/leads";
const sortable: readonly CrmSortableProperties[LeadsPath][] = ["createdAt"];
const filterable = ["status", "owner", "source"] as const;
const allStatuses = [...leadStatuses, "converted", "merged"] as const;

const present = (value: string | null | undefined): string => value ?? "";
const orNull = (value: string | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
};

/** The name a lead goes by in lists: its name, else its address (a lead has at least one). */
export const leadLabel = (lead: Pick<LeadResponse, "name" | "email">): string =>
  lead.name ?? lead.email ?? "";

function useStatusName(): (status: string) => string {
  const t = useT();
  return (status) => t(`crm.status.${status}`);
}

function useLeadSpecs(): readonly FieldSpec[] {
  const t = useT();
  const sources = useOptions("lead-source");
  return [
    { name: "name", label: t("crm.field.name"), maxLength: 200 },
    { name: "email", label: t("crm.field.email"), type: "email", maxLength: 254 },
    { name: "phone", label: t("crm.field.phone"), maxLength: 50 },
    { name: "companyName", label: t("crm.field.companyName"), maxLength: 200 },
    { name: "country", label: t("crm.field.country"), help: t("crm.help.country"), maxLength: 2 },
    { name: "language", label: t("crm.field.language"), help: t("crm.help.language"), maxLength: 10 },
    {
      name: "source",
      label: t("crm.field.source"),
      type: "select",
      options: sources.choices,
    },
    { name: "ownerId", label: t("crm.field.owner"), help: t("crm.help.owner"), format: "guid" },
    { name: "note", label: t("crm.field.note"), type: "textarea", wide: true, maxLength: 10000 },
  ];
}

/** The leads: a filtered list, the form of a new lead, and the selected lead (`/leads/<id>`) with its status, score, tags and history. */
export function LeadsPage(): ReactNode {
  const t = useT();
  const date = useDate();
  const client = useClient();
  const statusName = useStatusName();
  const sources = useOptions("lead-source");
  const [{ unassigned }, setSearch] = useSearchState({ unassigned: "" });
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  useCreateRequest(() => {
    setCreating(true);
  });
  const columns = useCallback(
    (open: (id: string) => void): readonly GridColumn<LeadResponse>[] => [
      {
        id: "name",
        header: t("crm.field.name"),
        hideable: false,
        cell: (lead) => (
          <RecordLink
            base="/leads"
            id={lead.id}
            variant="ghost"
            size="sm"
            onSelect={() => {
              open(lead.id);
            }}
          >
            {leadLabel(lead)}
          </RecordLink>
        ),
      },
      { id: "email", header: t("crm.field.email"), cell: (lead) => present(lead.email) },
      { id: "companyName", header: t("crm.field.companyName"), cell: (lead) => present(lead.companyName) },
      {
        id: "status",
        header: t("crm.field.status"),
        filter: {
          kind: "select",
          options: allStatuses.map((status) => ({ value: status, label: statusName(status) })),
        },
        cell: (lead) => <Badge>{statusName(lead.status)}</Badge>,
        value: (lead) => lead.status,
      },
      {
        id: "source",
        header: t("crm.field.source"),
        filter: { kind: "select", options: sources.choices },
        cell: (lead) => sources.name(lead.source),
        value: (lead) => lead.source,
      },
      { id: "score", header: t("crm.field.score"), cell: (lead) => lead.score ?? 0 },
      {
        id: "createdAt",
        header: t("crm.field.createdAt"),
        sortable: true,
        cell: (lead) => date(lead.createdAt),
      },
    ],
    // `statusName` is rebuilt on every render from the translator; `sources` follows the loaded list.
    [t, date, sources.items],
  );
  return (
    <ListPage<LeadResponse, CrmSortableProperties[LeadsPath], (typeof filterable)[number]>
      title={t("crm.leads.title")}
      description={t("crm.leads.description")}
      sortable={sortable}
      filterable={filterable}
      searchable
      searchLabel={t("crm.leads.search")}
      base="/leads"
      deps={[client, unassigned]}
      load={(query, signal) =>
        client.get("/api/v1/crm/leads", {
          query: { ...pageParameters(query, 25), ...(query.q === undefined ? {} : { q: query.q }) },
          sort: query.sort,
          filter: {
            ...query.filter,
            ...(unassigned === "1" && query.filter.owner === undefined ? { owner: "none" } : {}),
          },
          signal,
        })
      }
      columns={columns}
      getRowId={(lead) => lead.id}
      empty={{ none: t("crm.leads.none") }}
      toolbar={
        <Choice
          label={t("crm.leads.unassigned")}
          checked={unassigned === "1"}
          onChange={(event) => {
            setSearch({ unassigned: event.target.checked ? "1" : "" });
          }}
        />
      }
      actions={
        <Allowed permission="Crm.Leads.Create">
          <Button
            onClick={() => {
              setCreating(true);
            }}
          >
            {t("crm.leads.new")}
          </Button>
        </Allowed>
      }
      detail={(id, close, page) => <LeadDetail id={id} onChanged={page.reload} onClose={close} />}
      dialogs={(page) => (
        <Dialog
          open={creating}
          dismissible={!busy}
          title={t("crm.leads.new")}
          onClose={() => {
            setCreating(false);
          }}
        >
          <NewLead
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

function NewLead(props: {
  readonly onPending: (pending: boolean) => void;
  readonly onCreated: (id: string) => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const specs = useLeadSpecs();
  const validation = useValidation(specs);
  const [values, setValues] = useState<Values>({});
  const { onPending } = props;
  useEffect(() => {
    onPending(change.pending);
    return () => {
      onPending(false);
    };
  }, [change.pending, onPending]);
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
              client.post("/api/v1/crm/leads", {
                body: {
                  name: orNull(values.name),
                  email: orNull(values.email),
                  phone: orNull(values.phone),
                  companyName: orNull(values.companyName),
                  country: orNull(values.country),
                  language: orNull(values.language),
                  source: orNull(values.source),
                  note: orNull(values.note),
                  ownerId: orNull(values.ownerId),
                },
                headers: { "Idempotency-Key": key },
              }),
            { create: true },
          )
          .then((lead) => {
            if (lead !== undefined) {
              props.onCreated(lead.id);
            }
          });
      }}
    >
      <Stack>
        <Text tone="muted">{t("crm.leads.newHelp")}</Text>
        <Fields
          prefix="new-lead"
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

/** The open lead (`/leads/<id>`): its facts (editable until it is final), the moves between statuses, the workflow that needs a form (disqualify, convert, merge), erasure, tags, score and history. */
function LeadDetail(props: {
  readonly id: string;
  readonly onChanged: () => void;
  readonly onClose: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const statusName = useStatusName();
  const fields = useLeadSpecs();
  const move = (target: (typeof leadStatuses)[number]) => ({
    id: `status-${target}`,
    label: t("crm.action.moveTo", { status: statusName(target) }),
    permission: "Crm.Leads.Update",
    shown: (lead: LeadResponse) =>
      !isFinal(lead) &&
      lead.status !== target &&
      target !== "disqualified" &&
      !(lead.status === "disqualified" && target !== "working"),
    success: null,
    run: (lead: LeadResponse, key: string) =>
      client.post("/api/v1/crm/leads/{leadId}/actions/set-status", {
        path: { leadId: lead.id },
        body: { status: target, reason: null },
        headers: { "If-Match": ifMatch(lead), "Idempotency-Key": key },
      }),
  });
  return (
    <RecordSection<LeadResponse>
      key={props.id}
      load={(signal) => client.get("/api/v1/crm/leads/{leadId}", { path: { leadId: props.id }, signal })}
      title={leadLabel}
      stateField="status"
      fields={[
        ...fields,
        { name: "status", label: t("crm.field.status"), readOnly: true, display: "badge" },
        { name: "score", label: t("crm.field.score"), readOnly: true, display: "number" },
      ]}
      actions={[move("new"), move("working"), move("nurture"), move("qualified")]}
      update={{
        permission: "Crm.Leads.Update",
        shown: (lead) => !isFinal(lead),
        save: (lead, changes) =>
          client.patch("/api/v1/crm/leads/{leadId}", {
            path: { leadId: lead.id },
            body: changes,
            headers: { "If-Match": ifMatch(lead) },
          }),
      }}
      remove={{
        id: "erase",
        label: t("crm.action.erase"),
        permission: "Crm.Erase",
        ask: (lead) => ({
          title: t("crm.erase.title", { name: leadLabel(lead) }),
          detail: t("crm.erase.detail"),
          confirmLabel: t("crm.action.erase"),
        }),
        success: t("crm.erase.done"),
        run: async (lead) => {
          await client.post("/api/v1/crm/leads/{leadId}/actions/erase", { path: { leadId: lead.id } });
          return true;
        },
      }}
      related={[
        {
          id: "workflow",
          permission: "Crm.Leads.Read",
          render: (lead, changed) => (
            <>
              <LeadWorkflow lead={lead} onChanged={changed} />
              {isFinal(lead) || lead.email === null ? null : (
                <SendEmailButton
                  recipient={{ kind: "lead", id: lead.id, address: lead.email }}
                  onSent={changed}
                />
              )}
            </>
          ),
        },
        {
          id: "tags",
          title: t("crm.tags.title"),
          permission: "Crm.Leads.Read",
          render: (lead) => <RecordTags recordKind="lead" recordId={lead.id} readOnly={isFinal(lead)} />,
        },
        {
          id: "timeline",
          title: t("crm.timeline.title"),
          permission: "Crm.Activities.Read",
          render: (lead) => <CrmTimeline record={{ kind: "lead", id: lead.id }} />,
        },
        {
          id: "score",
          title: t("crm.score.title"),
          permission: "Crm.Leads.Read",
          render: (lead) => <LeadScore leadId={lead.id} version={lead.version} />,
        },
        {
          id: "history",
          title: t("crm.history.title"),
          permission: "Crm.Leads.Read",
          render: (lead) => <LeadHistory leadId={lead.id} version={lead.version} />,
        },
      ]}
      onChanged={props.onChanged}
      onRemoved={props.onClose}
      onClose={props.onClose}
    />
  );
}

type Workflow = "disqualify" | "convert" | "merge";

/** The three actions that need a form, as buttons and their dialogs; what a converted or merged lead became is shown instead for a final lead. */
function LeadWorkflow(props: { readonly lead: LeadResponse; readonly onChanged: () => void }): ReactNode {
  const t = useT();
  const dateTime = useDateTime();
  const [open, setOpen] = useState<Workflow | undefined>(undefined);
  const { lead } = props;
  const close = (): void => {
    setOpen(undefined);
  };
  const done = (): void => {
    setOpen(undefined);
    props.onChanged();
  };
  if (isFinal(lead)) {
    return (
      <Text tone="muted">
        {lead.status === "converted"
          ? t("crm.workflow.convertedAt", {
              at: lead.convertedAt === null ? "" : dateTime(lead.convertedAt ?? ""),
            })
          : t("crm.workflow.mergedInto", { id: lead.mergedIntoId ?? "" })}
      </Text>
    );
  }
  return (
    <>
      <Inline>
        <Allowed permission="Crm.Leads.Update">
          {lead.status === "disqualified" ? null : (
            <Button
              variant="outline"
              onClick={() => {
                setOpen("disqualify");
              }}
            >
              {t("crm.action.disqualify")}
            </Button>
          )}
        </Allowed>
        <Allowed permission="Crm.Leads.Convert">
          <Button
            onClick={() => {
              setOpen("convert");
            }}
          >
            {t("crm.action.convert")}
          </Button>
        </Allowed>
        <Allowed permission="Crm.Leads.Merge">
          <Button
            variant="outline"
            onClick={() => {
              setOpen("merge");
            }}
          >
            {t("crm.action.merge")}
          </Button>
        </Allowed>
      </Inline>
      <Dialog open={open === "disqualify"} title={t("crm.action.disqualify")} onClose={close}>
        {open === "disqualify" ? <DisqualifyForm lead={lead} onDone={done} onCancel={close} /> : null}
      </Dialog>
      <Dialog open={open === "convert"} title={t("crm.action.convert")} onClose={close}>
        {open === "convert" ? <ConvertForm lead={lead} onDone={done} onCancel={close} /> : null}
      </Dialog>
      <Dialog open={open === "merge"} title={t("crm.action.merge")} onClose={close}>
        {open === "merge" ? <MergeForm lead={lead} onDone={done} onCancel={close} /> : null}
      </Dialog>
    </>
  );
}

function FormShell(props: {
  readonly submitLabel: string;
  readonly pending: boolean;
  readonly problem: Parameters<typeof ProblemAlert>[0]["problem"] | undefined;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
  readonly children: ReactNode;
}): ReactNode {
  const t = useT();
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        props.onSubmit();
      }}
    >
      <Stack>
        {props.children}
        {props.problem === undefined ? null : <ProblemAlert problem={props.problem} />}
        <FormActions>
          <Button variant="outline" disabled={props.pending} onClick={props.onCancel}>
            {t("crm.cancel")}
          </Button>
          <Button type="submit" disabled={props.pending}>
            {props.submitLabel}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

function DisqualifyForm(props: {
  readonly lead: LeadResponse;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const reasons = useOptions("disqualify-reason");
  const specs = useMemo<readonly FieldSpec[]>(
    () => [
      {
        name: "reason",
        label: t("crm.field.reason"),
        type: "select",
        required: true,
        options: reasons.choices,
      },
    ],
    [t, reasons.choices],
  );
  const validation = useValidation(specs);
  const [values, setValues] = useState<Values>({});
  return (
    <FormShell
      submitLabel={t("crm.action.disqualify")}
      pending={change.pending}
      problem={change.problem}
      onCancel={props.onCancel}
      onSubmit={() => {
        if (!validation.check(values)) {
          return;
        }
        void change
          .run((key) =>
            client.post("/api/v1/crm/leads/{leadId}/actions/set-status", {
              path: { leadId: props.lead.id },
              body: { status: "disqualified", reason: values.reason ?? null },
              headers: { "If-Match": ifMatch(props.lead), "Idempotency-Key": key },
            }),
          )
          .then((lead) => {
            if (lead !== undefined) {
              props.onDone();
            }
          });
      }}
    >
      <Fields
        prefix="disqualify"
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
    </FormShell>
  );
}

function ConvertForm(props: {
  readonly lead: LeadResponse;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const { lead } = props;
  const pipelines = useResource((signal) => client.get("/api/v1/crm/pipelines", { signal }), [client]);
  const [values, setValues] = useState<Values>(() => {
    const [first, ...rest] = (lead.name ?? "").trim().split(/\s+/);
    return {
      firstName: first ?? "",
      lastName: rest.join(" "),
      companyName: present(lead.companyName),
      pipelineId: "",
      stageId: "",
      dealName: "",
    };
  });
  const [withCompany, setWithCompany] = useState(() => present(lead.companyName) !== "");
  const [withDeal, setWithDeal] = useState(false);
  const all = pipelines.result.state === "done" ? pipelines.result.value.items.filter((p) => p.active) : [];
  const pipeline = all.find((p) => p.id === values.pipelineId) ?? all[0];
  const openStages = (pipeline?.stages ?? []).filter((stage) => stage.kind === "open");
  // A stage picked before the pipeline changed belongs to the old pipeline: only a stage of the current one counts.
  const stageId = openStages.find((stage) => stage.id === values.stageId)?.id ?? openStages[0]?.id ?? null;
  const specs = useMemo<readonly FieldSpec[]>(
    () => [
      { name: "firstName", label: t("crm.convert.firstName"), required: true, maxLength: 100 },
      { name: "lastName", label: t("crm.convert.lastName"), required: true, maxLength: 100 },
    ],
    [t],
  );
  const validation = useValidation(specs);
  const set = (name: string, value: string): void => {
    const next = { ...values, [name]: value };
    setValues(next);
    validation.edit(name, next);
  };
  const dealSpecs: readonly FieldSpec[] = [
    { name: "dealName", label: t("crm.convert.dealName"), required: true, maxLength: 200 },
    {
      name: "pipelineId",
      label: t("crm.field.pipeline"),
      type: "select",
      options: all.map((p) => ({ value: p.id, label: p.name })),
    },
    {
      name: "stageId",
      label: t("crm.field.stage"),
      type: "select",
      options: openStages.map((s) => ({ value: s.id, label: s.name })),
    },
  ];
  return (
    <FormShell
      submitLabel={t("crm.action.convert")}
      pending={change.pending}
      problem={change.problem}
      onCancel={props.onCancel}
      onSubmit={() => {
        if (!validation.check(values)) {
          return;
        }
        void change
          .run((key) =>
            client.post("/api/v1/crm/leads/{leadId}/actions/convert", {
              path: { leadId: lead.id },
              body: {
                person: {
                  id: null,
                  firstName: orNull(values.firstName),
                  lastName: orNull(values.lastName),
                  title: null,
                  confirmDistinct: false,
                },
                company:
                  withCompany && orNull(values.companyName) !== null
                    ? {
                        id: null,
                        name: orNull(values.companyName),
                        kind: "legalEntity",
                        registrationNumber: null,
                        taxNumber: null,
                        country: lead.country,
                      }
                    : {
                        id: null,
                        name: null,
                        kind: null,
                        registrationNumber: null,
                        taxNumber: null,
                        country: null,
                      },
                opportunity: withDeal
                  ? {
                      name: orNull(values.dealName),
                      pipelineId: pipeline?.id ?? null,
                      stageId,
                      value: null,
                      currency: null,
                      expectedClose: null,
                    }
                  : {
                      name: null,
                      pipelineId: null,
                      stageId: null,
                      value: null,
                      currency: null,
                      expectedClose: null,
                    },
                relationshipCode: null,
                position: null,
                membership: withCompany && orNull(values.companyName) !== null,
              },
              headers: { "If-Match": ifMatch(lead), "Idempotency-Key": key },
            }),
          )
          .then((converted) => {
            if (converted !== undefined) {
              props.onDone();
            }
          });
      }}
    >
      <Text tone="muted">{t("crm.convert.help")}</Text>
      <Fields
        prefix="convert"
        specs={specs}
        values={values}
        errors={{ ...validation.errors, ...change.fields }}
        disabled={change.pending}
        onChange={set}
      />
      <Choice
        label={t("crm.convert.withCompany")}
        checked={withCompany}
        onChange={(event) => {
          setWithCompany(event.target.checked);
        }}
      />
      {withCompany ? (
        <Fields
          prefix="convert-company"
          specs={[{ name: "companyName", label: t("crm.field.companyName"), maxLength: 200 }]}
          values={values}
          errors={{}}
          disabled={change.pending}
          onChange={set}
        />
      ) : null}
      <Choice
        label={t("crm.convert.withDeal")}
        checked={withDeal}
        onChange={(event) => {
          setWithDeal(event.target.checked);
        }}
      />
      {withDeal ? (
        pipelines.result.state === "loading" ? (
          <Spinner label={t("crm.loading")} />
        ) : (
          <Fields
            prefix="convert-deal"
            specs={dealSpecs}
            values={{
              ...values,
              pipelineId: pipeline?.id ?? "",
              stageId: stageId ?? "",
            }}
            errors={{}}
            disabled={change.pending}
            onChange={set}
          />
        )
      ) : null}
    </FormShell>
  );
}

function MergeForm(props: {
  readonly lead: LeadResponse;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const [other, setOther] = useState("");
  const [search, setSearch] = useState("");
  // The candidates are found by search (name, e-mail or company), 25 at a time: a long list cannot be scrolled, and a lead that is final cannot take part.
  const candidates = useResource(
    (signal) =>
      client.get("/api/v1/crm/leads", {
        query: { limit: 25, ...(search.trim() === "" ? {} : { q: search.trim() }) },
        signal,
      }),
    [client, search],
  );
  const choices =
    candidates.result.state === "done"
      ? candidates.result.value.items
          .filter((candidate) => candidate.id !== props.lead.id && !isFinal(candidate))
          .map((candidate) => ({ value: candidate.id, label: leadLabel(candidate) }))
      : [];
  const specs: readonly FieldSpec[] = [
    {
      name: "otherLeadId",
      label: t("crm.merge.other"),
      help: t("crm.merge.help"),
      type: "select",
      required: true,
      options: choices,
    },
  ];
  return (
    <FormShell
      submitLabel={t("crm.action.merge")}
      pending={change.pending}
      problem={change.problem}
      onCancel={props.onCancel}
      onSubmit={() => {
        if (other === "") {
          return;
        }
        void change
          .run((key) =>
            client.post("/api/v1/crm/leads/{leadId}/actions/merge", {
              path: { leadId: props.lead.id },
              body: { otherLeadId: other },
              headers: { "If-Match": ifMatch(props.lead), "Idempotency-Key": key },
            }),
          )
          .then((merged) => {
            if (merged !== undefined) {
              props.onDone();
            }
          });
      }}
    >
      <Text tone="muted">{t("crm.merge.warning")}</Text>
      <Input
        aria-label={t("crm.merge.search")}
        placeholder={t("crm.merge.search")}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <Fields
        prefix="merge"
        specs={specs}
        values={{ otherLeadId: other }}
        errors={change.fields}
        disabled={change.pending}
        onChange={(_name, value) => {
          setOther(value);
        }}
      />
    </FormShell>
  );
}

function LeadScore(props: { readonly leadId: string; readonly version: string }): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const score = useResource(
    (signal) => client.get("/api/v1/crm/leads/{leadId}/score", { path: { leadId: props.leadId }, signal }),
    [client, props.leadId, props.version],
  );
  if (score.result.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (score.result.state === "failed") {
    return <ProblemAlert problem={score.result.problem} onRetry={score.reload} />;
  }
  const { entries, score: total } = score.result.value;
  return (
    <Stack>
      <Text>{t("crm.score.total", { score: total })}</Text>
      {entries.length === 0 ? (
        <Text tone="muted">{t("crm.score.none")}</Text>
      ) : (
        <ul>
          {entries.map((entry) => (
            <li key={`${entry.ruleId}:${entry.triggerKey}:${entry.createdAt}`}>
              {t(entry.live ? "crm.score.entry" : "crm.score.entryExpired", {
                points: entry.points,
                trigger: entry.triggerKey,
                at: dateTime(entry.createdAt),
              })}
            </li>
          ))}
        </ul>
      )}
    </Stack>
  );
}

function LeadHistory(props: { readonly leadId: string; readonly version: string }): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const statusName = useStatusName();
  const history = useResource(
    (signal) => client.get("/api/v1/crm/leads/{leadId}/history", { path: { leadId: props.leadId }, signal }),
    [client, props.leadId, props.version],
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
        <li key={`${item.at}:${item.to}`}>
          {t("crm.history.entry", {
            at: dateTime(item.at),
            from: item.from === null ? "" : statusName(item.from),
            to: statusName(item.to),
          })}
          {item.reason === null ? "" : ` (${item.reason})`}
        </li>
      ))}
    </ul>
  );
}
