import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed, useAuthUser } from "@eolent/core/react";
import { ListPage, ProblemAlert, RecordLink, pageParameters, useDateTime, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import { Badge, Button, Dialog, Inline, Spinner, Stack, Text } from "@eolent/ui";
import type { GridColumn } from "@eolent/ui";
import type { CrmSortableProperties } from "./api.ts";
import { useClient } from "./client.tsx";
import { EmailView } from "./email.tsx";
import { isGuid, recordLink, toInstant } from "./record.ts";
import type { ActivityResponse, RecordRef } from "./record.ts";

/** The kinds of activity a person writes by hand (a logged e-mail is made by the composer and the mail log). */
export const activityKinds = ["call", "meeting", "task", "note"] as const;

const orNull = (value: string | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
};

function useKindName(): (kind: string) => string {
  const t = useT();
  return (kind) => t(`crm.activity.kind.${kind}`);
}

function useSpecs(kind: string): readonly FieldSpec[] {
  const t = useT();
  return useMemo(() => {
    const base: FieldSpec[] = [
      { name: "subject", label: t("crm.field.subject"), required: true, maxLength: 255 },
      { name: "body", label: t("crm.field.body"), type: "textarea", wide: true, maxLength: 10000 },
    ];
    if (kind === "task") {
      base.push({ name: "dueAt", label: t("crm.field.dueAt"), type: "datetime", required: true });
    } else if (kind === "meeting") {
      base.push(
        { name: "startsAt", label: t("crm.field.startsAt"), type: "datetime", required: true },
        { name: "endsAt", label: t("crm.field.endsAt"), type: "datetime", required: true },
        { name: "location", label: t("crm.field.location"), maxLength: 255 },
      );
    } else {
      base.push({
        name: "occurredAt",
        label: t("crm.field.occurredAt"),
        type: "datetime",
        help: t("crm.help.occurredAt"),
      });
    }
    base.push({ name: "ownerId", label: t("crm.field.owner"), help: t("crm.help.owner"), format: "guid" });
    return base;
  }, [t, kind]);
}

/** The dialog that logs an activity on a record (call, meeting, task or note), linked to it. */
export function ActivityDialog(props: {
  readonly open: boolean;
  readonly record: RecordRef;
  readonly onClose: () => void;
  readonly onCreated: (activity: ActivityResponse) => void;
}): ReactNode {
  const t = useT();
  return (
    <Dialog open={props.open} title={t("crm.activity.new")} onClose={props.onClose}>
      <ActivityForm record={props.record} onCancel={props.onClose} onCreated={props.onCreated} />
    </Dialog>
  );
}

function ActivityForm(props: {
  readonly record: RecordRef;
  readonly onCancel: () => void;
  readonly onCreated: (activity: ActivityResponse) => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const [kind, setKind] = useState<string>("note");
  const specs = useSpecs(kind);
  const all = useMemo<readonly FieldSpec[]>(
    () => [
      {
        name: "kind",
        label: t("crm.field.kind"),
        type: "select",
        required: true,
        options: activityKinds.map((value) => ({ value, label: t(`crm.activity.kind.${value}`) })),
      },
      ...specs,
    ],
    [t, specs],
  );
  const validation = useValidation(all);
  const [values, setValues] = useState<Values>({ kind: "note" });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check({ ...values, kind })) {
          return;
        }
        const startsAt = toInstant(values.startsAt);
        const endsAt = toInstant(values.endsAt);
        void change
          .run(
            (key) =>
              client.post("/api/v1/crm/activities", {
                body: {
                  kind,
                  subject: orNull(values.subject),
                  body: orNull(values.body),
                  ownerId: orNull(values.ownerId),
                  occurredAt: kind === "call" || kind === "note" ? toInstant(values.occurredAt) : null,
                  startsAt: kind === "meeting" ? startsAt : null,
                  endsAt: kind === "meeting" ? endsAt : null,
                  dueAt: kind === "task" ? toInstant(values.dueAt) : null,
                  location: kind === "meeting" ? orNull(values.location) : null,
                  links: [recordLink(props.record)],
                  attendees: null,
                },
                headers: { "Idempotency-Key": key },
              }),
            { create: true },
          )
          .then((activity) => {
            if (activity !== undefined) {
              props.onCreated(activity);
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix="activity"
          specs={all}
          values={{ ...values, kind }}
          errors={{ ...validation.errors, ...change.fields }}
          disabled={change.pending}
          onChange={(name, value) => {
            if (name === "kind") {
              setKind(value);
              return;
            }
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

/** One activity opened from a timeline or the task list: its facts, _Mark done_ or _Reopen_ for a task, and _Delete_. */
export function ActivityView(props: {
  readonly open: boolean;
  readonly id: string | undefined;
  readonly onClose: () => void;
  readonly onChanged: () => void;
}): ReactNode {
  const t = useT();
  return (
    <Dialog
      open={props.open && props.id !== undefined}
      title={t("crm.activity.title")}
      onClose={props.onClose}
    >
      {props.id === undefined ? null : (
        <ActivityBody key={props.id} id={props.id} onClose={props.onClose} onChanged={props.onChanged} />
      )}
    </Dialog>
  );
}

function ActivityBody(props: {
  readonly id: string;
  readonly onClose: () => void;
  readonly onChanged: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const kindName = useKindName();
  const change = useChange();
  const [reading, setReading] = useState(false);
  const activity = useResource(
    (signal) => client.get("/api/v1/crm/activities/{activityId}", { path: { activityId: props.id }, signal }),
    [client, props.id],
  );
  if (activity.result.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (activity.result.state === "failed") {
    return <ProblemAlert problem={activity.result.problem} onRetry={activity.reload} />;
  }
  const item = activity.result.value;
  const when = item.dueAt ?? item.startsAt ?? item.occurredAt ?? item.at;
  const done = item.doneAt !== null;
  return (
    <Stack>
      <Inline>
        <Badge>{kindName(item.kind)}</Badge>
        {item.kind === "task" ? <Badge>{done ? t("crm.task.done") : t("crm.task.open")}</Badge> : null}
      </Inline>
      <Text weight="semibold">{item.subject}</Text>
      <Text tone="muted">{dateTime(when)}</Text>
      {item.location === null ? null : <Text>{item.location}</Text>}
      {item.body === null ? null : <Text>{item.body}</Text>}
      {item.emailMessageId === null || item.emailMessageId === undefined ? null : (
        <Allowed permission="Crm.Email.Read">
          <Inline>
            <Button
              variant="outline"
              onClick={() => {
                setReading(true);
              }}
            >
              {t("crm.activity.openMessage")}
            </Button>
          </Inline>
          <EmailView
            id={reading ? item.emailMessageId : undefined}
            onClose={() => {
              setReading(false);
            }}
          />
        </Allowed>
      )}
      {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
      <FormActions>
        {item.kind === "task" ? (
          <Allowed permission="Crm.Activities.Update">
            <Button
              disabled={change.pending}
              onClick={() => {
                void change
                  .run((key) =>
                    client.post("/api/v1/crm/activities/{activityId}/actions/set-done", {
                      path: { activityId: item.id },
                      body: { done: !done },
                      headers: { "If-Match": ifMatch(item), "Idempotency-Key": key },
                    }),
                  )
                  .then((changed) => {
                    if (changed !== undefined) {
                      props.onChanged();
                      props.onClose();
                    }
                  });
              }}
            >
              {done ? t("crm.task.reopen") : t("crm.task.markDone")}
            </Button>
          </Allowed>
        ) : null}
        {item.kind === "email" ? null : (
          <Allowed permission="Crm.Activities.Update">
            <Button
              variant="outline"
              disabled={change.pending}
              onClick={() => {
                void change
                  .run(() =>
                    client
                      .delete("/api/v1/crm/activities/{activityId}", { path: { activityId: item.id } })
                      .then(() => true),
                  )
                  .then((removed) => {
                    if (removed === true) {
                      props.onChanged();
                      props.onClose();
                    }
                  });
              }}
            >
              {t("crm.activity.delete")}
            </Button>
          </Allowed>
        )}
        <Button variant="outline" onClick={props.onClose}>
          {t("crm.close")}
        </Button>
      </FormActions>
    </Stack>
  );
}

const sortable: readonly CrmSortableProperties["/api/v1/crm/activities"][] = ["at"];
const filterable = ["kind", "owner", "state", "record"] as const;

/** My tasks: the open tasks of the signed-in person, soonest first (the list of all open tasks when the person's id is not known to the screen). */
export function MyTasksPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const user = useAuthUser();
  const me = isGuid(user?.subject) ? user.subject : undefined;
  const [viewing, setViewing] = useState<string | undefined>(undefined);
  const columns = useMemo(
    (): readonly GridColumn<ActivityResponse>[] => [
      {
        id: "subject",
        header: t("crm.field.subject"),
        hideable: false,
        cell: (task) => (
          <RecordLink
            base="/tasks"
            id={task.id}
            variant="ghost"
            size="sm"
            onSelect={() => {
              setViewing(task.id);
            }}
          >
            {task.subject}
          </RecordLink>
        ),
      },
      {
        id: "at",
        header: t("crm.field.dueAt"),
        sortable: true,
        cell: (task) => (task.dueAt === null ? "" : dateTime(task.dueAt)),
      },
    ],
    [t, dateTime],
  );
  return (
    <ListPage<ActivityResponse, CrmSortableProperties["/api/v1/crm/activities"], (typeof filterable)[number]>
      title={t("crm.tasks.title")}
      description={me === undefined ? t("crm.tasks.descriptionAll") : t("crm.tasks.description")}
      sortable={sortable}
      filterable={filterable}
      defaultSort={["at"]}
      base="/tasks"
      deps={[client, me]}
      load={(query, signal) =>
        client.get("/api/v1/crm/activities", {
          query: pageParameters(query, 25),
          sort: query.sort,
          filter: { kind: "task", state: "open", ...(me === undefined ? {} : { owner: me }) },
          signal,
        })
      }
      columns={columns}
      getRowId={(task) => task.id}
      empty={{ none: t("crm.tasks.none") }}
      exportable={false}
      dialogs={(page) => (
        <ActivityView
          open={viewing !== undefined}
          id={viewing}
          onClose={() => {
            setViewing(undefined);
          }}
          onChanged={page.reload}
        />
      )}
    />
  );
}
