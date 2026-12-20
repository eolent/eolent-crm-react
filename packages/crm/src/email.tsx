import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Allowed } from "@eolent/core/react";
import { ListPage, ProblemAlert, RecordLink, pageParameters, useDateTime, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import { Alert, AlertDescription, Badge, Button, Dialog, Inline, Spinner, Stack, Text } from "@eolent/ui";
import type { GridColumn } from "@eolent/ui";
import type { CrmPaths, CrmSortableProperties } from "./api.ts";
import { useClient } from "./client.tsx";

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;
/** A logged message as the API shows it (its subject and body need `Crm.Email.Read`). */
export type EmailMessageResponse = JsonBody<CrmPaths["/api/v1/crm/emails/{messageId}"]["get"]>;
type ReviewItem = JsonBody<CrmPaths["/api/v1/crm/mail/review"]["get"]>["items"][number];

/** Who a message is written to: a lead or a person of the CRM, with the address when the screen knows it (it is used only to warn about a suppressed address). */
export interface Recipient {
  readonly kind: "lead" | "person";
  readonly id: string;
  readonly address?: string | null | undefined;
}

const orNull = (value: string | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
};

/**
 * The composer: a one-to-one message to a lead or person, from a template or written by hand. The message is sent for the signed-in person (Reply-To is theirs, From is the tenant's) and logged on the record. A recipient whose address is on the
 * suppression list gets a warning, not a refusal: suppression stops bulk and nurture messages, not a person writing to a person (PRD C4). Needs `Crm.Email.Send`.
 */
export function EmailComposer(props: {
  readonly open: boolean;
  readonly recipient: Recipient;
  /** A deal the message is also logged on. */
  readonly opportunityId?: string | undefined;
  readonly onClose: () => void;
  readonly onSent: () => void;
}): ReactNode {
  const t = useT();
  return (
    <Dialog open={props.open} title={t("crm.email.new")} onClose={props.onClose}>
      <Composer {...props} />
    </Dialog>
  );
}

function Composer(props: {
  readonly recipient: Recipient;
  readonly opportunityId?: string | undefined;
  readonly onClose: () => void;
  readonly onSent: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const [values, setValues] = useState<Values>({});
  const address = props.recipient.address ?? undefined;
  const templates = useResource((signal) => client.get("/api/v1/crm/email-templates", { signal }), [client]);
  const suppressed = useResource(
    async (signal) =>
      address === undefined || address === ""
        ? undefined
        : client.get("/api/v1/crm/suppressions", { filter: { address }, query: { limit: 1 }, signal }),
    [client, address],
  );
  const choices =
    templates.result.state === "done"
      ? templates.result.value.items
          .filter((template) => template.active)
          .map((template) => ({ value: template.id, label: `${template.name} (${template.language})` }))
      : [];
  const fromTemplate = (values.templateId ?? "") !== "";
  const specs = useMemo<readonly FieldSpec[]>(
    () => [
      {
        name: "templateId",
        label: t("crm.email.template"),
        help: t("crm.email.templateHelp"),
        type: "select",
        options: choices,
      },
      ...(fromTemplate
        ? []
        : ([
            { name: "subject", label: t("crm.field.subject"), required: true, maxLength: 255 },
            {
              name: "body",
              label: t("crm.email.body"),
              type: "textarea",
              required: true,
              wide: true,
              maxLength: 100000,
            },
          ] as const)),
    ],
    [t, choices, fromTemplate],
  );
  const validation = useValidation(specs);
  const isSuppressed = suppressed.result.state === "done" && (suppressed.result.value?.items.length ?? 0) > 0;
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
              client.post("/api/v1/crm/emails", {
                body: {
                  recipients: [{ kind: props.recipient.kind, id: props.recipient.id }],
                  templateId: orNull(values.templateId),
                  subject: fromTemplate ? null : orNull(values.subject),
                  body: fromTemplate ? null : orNull(values.body),
                  opportunityId: props.opportunityId ?? null,
                },
                headers: { "Idempotency-Key": key },
              }),
            { create: true, success: t("crm.email.sent") },
          )
          .then((sent) => {
            if (sent !== undefined) {
              props.onSent();
            }
          });
      }}
    >
      <Stack>
        {isSuppressed ? (
          <Alert>
            <AlertDescription>{t("crm.email.suppressed")}</AlertDescription>
          </Alert>
        ) : null}
        {templates.result.state === "failed" ? (
          <ProblemAlert problem={templates.result.problem} onRetry={templates.reload} />
        ) : null}
        <Fields
          prefix="email"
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
          <Button variant="outline" disabled={change.pending} onClick={props.onClose}>
            {t("crm.cancel")}
          </Button>
          <Button type="submit" disabled={change.pending}>
            {t("crm.email.send")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

/** A _Send e-mail_ button that opens the composer for a recipient; shown with `Crm.Email.Send`. */
export function SendEmailButton(props: {
  readonly recipient: Recipient;
  readonly onSent?: () => void;
}): ReactNode {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Allowed permission="Crm.Email.Send">
      <Button
        variant="outline"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t("crm.email.new")}
      </Button>
      <EmailComposer
        open={open}
        recipient={props.recipient}
        onClose={() => {
          setOpen(false);
        }}
        onSent={() => {
          setOpen(false);
          props.onSent?.();
        }}
      />
    </Allowed>
  );
}

/** One logged message in a dialog: direction, time, participants, subject and body. Needs `Crm.Email.Read`; reads the message only when opened. */
export function EmailView(props: {
  readonly id: string | undefined;
  readonly onClose: () => void;
}): ReactNode {
  const t = useT();
  return (
    <Dialog open={props.id !== undefined} title={t("crm.email.title")} onClose={props.onClose}>
      {props.id === undefined ? null : <EmailBody key={props.id} id={props.id} onClose={props.onClose} />}
    </Dialog>
  );
}

function EmailBody(props: { readonly id: string; readonly onClose: () => void }): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const message = useResource(
    (signal) => client.get("/api/v1/crm/emails/{messageId}", { path: { messageId: props.id }, signal }),
    [client, props.id],
  );
  if (message.result.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (message.result.state === "failed") {
    return <ProblemAlert problem={message.result.problem} onRetry={message.reload} />;
  }
  const mail = message.result.value;
  return (
    <Stack>
      <Inline>
        <Badge>{t(`crm.email.direction.${mail.direction}`)}</Badge>
        <Text tone="muted">{dateTime(mail.sentAt)}</Text>
      </Inline>
      <Text weight="semibold">{mail.subject ?? t("crm.email.noSubject")}</Text>
      <ul>
        {mail.participants.map((participant) => (
          <li key={`${participant.role}:${participant.address}`}>
            {t(`crm.email.role.${participant.role}`)}: {participant.address}
          </li>
        ))}
      </ul>
      {mail.body === null ? <Text tone="muted">{t("crm.email.noBody")}</Text> : <Text>{mail.body}</Text>}
      <FormActions>
        <Button variant="outline" onClick={props.onClose}>
          {t("crm.close")}
        </Button>
      </FormActions>
    </Stack>
  );
}

const reviewSortable: readonly CrmSortableProperties["/api/v1/crm/mail/review"][] = ["sentAt"];

/** The review list: inbound messages that matched no lead or person. A message is linked to records (it becomes an e-mail activity on each) or ignored. */
export function MailReviewPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const [linking, setLinking] = useState<ReviewItem | undefined>(undefined);
  const change = useChange();
  const columns = useCallback(
    (open: (id: string) => void): readonly GridColumn<ReviewItem>[] => [
      {
        id: "subject",
        header: t("crm.field.subject"),
        hideable: false,
        cell: (item) => (
          <RecordLink
            base="/mail-review"
            id={item.id}
            variant="ghost"
            size="sm"
            onSelect={() => {
              open(item.id);
            }}
          >
            {item.subject ?? t("crm.email.noSubject")}
          </RecordLink>
        ),
      },
      { id: "sentAt", header: t("crm.email.sentAt"), sortable: true, cell: (item) => dateTime(item.sentAt) },
    ],
    [t, dateTime],
  );
  return (
    <ListPage<ReviewItem, CrmSortableProperties["/api/v1/crm/mail/review"], never>
      title={t("crm.review.title")}
      description={t("crm.review.description")}
      sortable={reviewSortable}
      filterable={[]}
      base="/mail-review"
      deps={[client]}
      load={(query, signal) =>
        client.get("/api/v1/crm/mail/review", { query: pageParameters(query, 25), signal })
      }
      columns={columns}
      getRowId={(item) => item.id}
      empty={{ none: t("crm.review.none") }}
      exportable={false}
      detail={(id, close, page) => (
        <Stack>
          <Inline>
            <Allowed permission="Crm.Activities.Create">
              <Button
                onClick={() => {
                  setLinking({ id } as ReviewItem);
                }}
              >
                {t("crm.review.link")}
              </Button>
            </Allowed>
            <Allowed permission="Crm.Activities.Update">
              <Button
                variant="outline"
                disabled={change.pending}
                onClick={() => {
                  void change
                    .run(
                      () =>
                        client
                          .post("/api/v1/crm/mail/review/{messageId}/actions/ignore", {
                            path: { messageId: id },
                          })
                          .then(() => true),
                      { failure: "toast", success: t("crm.review.ignored") },
                    )
                    .then((done) => {
                      if (done === true) {
                        close();
                        page.reload();
                      }
                    });
                }}
              >
                {t("crm.review.ignore")}
              </Button>
            </Allowed>
            <Button variant="outline" onClick={close}>
              {t("crm.close")}
            </Button>
          </Inline>
          <Allowed permission="Crm.Email.Read">
            <EmailBody id={id} onClose={close} />
          </Allowed>
        </Stack>
      )}
      dialogs={(page) => (
        <>
          <LinkDialog
            message={linking}
            onClose={() => {
              setLinking(undefined);
            }}
            onLinked={() => {
              setLinking(undefined);
              page.setSelected(undefined);
              page.reload();
            }}
          />
        </>
      )}
    />
  );
}

function LinkDialog(props: {
  readonly message: ReviewItem | undefined;
  readonly onClose: () => void;
  readonly onLinked: () => void;
}): ReactNode {
  const t = useT();
  return (
    <Dialog open={props.message !== undefined} title={t("crm.review.link")} onClose={props.onClose}>
      {props.message === undefined ? null : (
        <LinkForm
          key={props.message.id}
          id={props.message.id}
          onCancel={props.onClose}
          onLinked={props.onLinked}
        />
      )}
    </Dialog>
  );
}

function LinkForm(props: {
  readonly id: string;
  readonly onCancel: () => void;
  readonly onLinked: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const specs: readonly FieldSpec[] = [
    {
      name: "kind",
      label: t("crm.review.recordKind"),
      type: "select",
      required: true,
      options: (["lead", "person", "company", "opportunity"] as const).map((kind) => ({
        value: kind,
        label: t(`crm.record.${kind}`),
      })),
    },
    { name: "recordId", label: t("crm.review.recordId"), required: true, format: "guid" },
  ];
  const validation = useValidation(specs);
  const [values, setValues] = useState<Values>({ kind: "lead" });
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
              client
                .post("/api/v1/crm/mail/review/{messageId}/actions/link", {
                  path: { messageId: props.id },
                  body: {
                    links: [
                      {
                        kind: values.kind ?? "lead",
                        recordId: orNull(values.recordId),
                        module: null,
                        entityType: null,
                        entityId: null,
                      },
                    ],
                  },
                  headers: { "Idempotency-Key": key },
                })
                .then(() => true),
            { failure: "inline" },
          )
          .then((done) => {
            if (done === true) {
              props.onLinked();
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix="link"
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
            {t("crm.review.link")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}
