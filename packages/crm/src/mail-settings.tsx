import { useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed } from "@eolent/core/react";
import { ProblemAlert, useDateTime, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { integerOrNull } from "@eolent/shell/forms";
import type { FieldSpec } from "@eolent/shell/forms";
import { Badge, Button, Heading, Inline, Spinner, Stack, Text } from "@eolent/ui";
import { AdminForm, AdminPage, text } from "./admin-page.tsx";
import { useClient } from "./client.tsx";
import type { CrmPaths } from "./api.ts";

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;
type Template = JsonBody<CrmPaths["/api/v1/crm/email-templates"]["get"]>["items"][number];
type Mailbox = JsonBody<CrmPaths["/api/v1/crm/mailboxes"]["get"]>["items"][number];
type Rule = JsonBody<CrmPaths["/api/v1/crm/rules"]["get"]>["items"][number];
type Suppression = JsonBody<CrmPaths["/api/v1/crm/suppressions"]["get"]>["items"][number];

const yes = (value: boolean): string => (value ? "true" : "false");

/** The e-mail templates, by name and language, with the turned-off ones; add and change need `Crm.Email.Templates.Manage`. */
export function EmailTemplatesPage(): ReactNode {
  const t = useT();
  const client = useClient();
  return (
    <AdminPage<Template>
      title={t("crm.templates.title")}
      description={t("crm.templates.description")}
      permission="Crm.Email.Templates.Manage"
      addLabel={t("crm.templates.add")}
      editTitle={t("crm.templates.edit")}
      none={t("crm.templates.none")}
      deps={[client]}
      load={(signal) =>
        client.get("/api/v1/crm/email-templates", { query: { includeInactive: true }, signal })
      }
      columns={[
        { header: t("crm.field.name"), cell: (item) => item.name },
        { header: t("crm.templates.language"), cell: (item) => item.language },
        { header: t("crm.templates.subject"), cell: (item) => item.subject },
        {
          header: t("crm.field.state"),
          cell: (item) => (
            <Badge variant={item.active ? "success" : "outline"}>
              {item.active ? t("crm.state.active") : t("crm.state.inactive")}
            </Badge>
          ),
        },
      ]}
      editLabel={(item) => t("crm.templates.editNamed", { name: item.name, language: item.language })}
      form={({ item, onDone, onCancel }) => <TemplateForm item={item} onDone={onDone} onCancel={onCancel} />}
    />
  );
}

function TemplateForm(props: {
  readonly item: Template | undefined;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const { item } = props;
  const specs: readonly FieldSpec[] = [
    { name: "name", label: t("crm.field.name"), required: true, maxLength: 100 },
    {
      name: "language",
      label: t("crm.templates.language"),
      required: true,
      maxLength: 10,
      help: t("crm.templates.languageHelp"),
    },
    { name: "subject", label: t("crm.templates.subject"), required: true, maxLength: 200 },
    {
      name: "body",
      label: t("crm.templates.body"),
      type: "textarea",
      required: true,
      help: t("crm.templates.bodyHelp"),
    },
    { name: "purpose", label: t("crm.templates.purpose"), maxLength: 100 },
    ...(item === undefined
      ? []
      : ([{ name: "active", label: t("crm.state.active"), type: "checkbox" }] as const)),
  ];
  return (
    <AdminForm
      prefix="template"
      specs={specs}
      create={item === undefined}
      initial={{
        name: item?.name ?? "",
        language: item?.language ?? "",
        subject: item?.subject ?? "",
        body: item?.body ?? "",
        purpose: item?.purpose ?? "",
        active: yes(item?.active ?? true),
      }}
      submit={(values, key) =>
        item === undefined
          ? client.post("/api/v1/crm/email-templates", {
              body: {
                name: text(values, "name"),
                language: text(values, "language"),
                subject: text(values, "subject"),
                body: text(values, "body"),
                purpose: text(values, "purpose"),
              },
              headers: { "Idempotency-Key": key },
            })
          : client.patch("/api/v1/crm/email-templates/{templateId}", {
              path: { templateId: item.id },
              body: {
                name: text(values, "name"),
                language: text(values, "language"),
                subject: text(values, "subject"),
                body: text(values, "body"),
                purpose: text(values, "purpose"),
                active: values.active === "true",
              },
              headers: { "If-Match": ifMatch(item), "Idempotency-Key": key },
            })
      }
      onDone={props.onDone}
      onCancel={props.onCancel}
    />
  );
}

/** The mailboxes the module reads incoming mail from (IMAP). The password is sent when it is typed and never shown again; `Crm.Mailboxes.Manage`. */
export function MailboxesPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  return (
    <AdminPage<Mailbox>
      title={t("crm.mailboxes.title")}
      description={t("crm.mailboxes.description")}
      permission="Crm.Mailboxes.Manage"
      addLabel={t("crm.mailboxes.add")}
      editTitle={t("crm.mailboxes.edit")}
      none={t("crm.mailboxes.none")}
      deps={[client]}
      load={(signal) => client.get("/api/v1/crm/mailboxes", { signal })}
      columns={[
        { header: t("crm.field.name"), cell: (item) => item.name },
        { header: t("crm.mailboxes.host"), cell: (item) => `${item.host}:${String(item.port)}` },
        { header: t("crm.mailboxes.user"), cell: (item) => item.userName },
        { header: t("crm.field.state"), cell: (item) => item.status },
        {
          header: t("crm.mailboxes.polled"),
          cell: (item) => (item.lastPolledAt === null ? "" : dateTime(item.lastPolledAt)),
        },
      ]}
      editLabel={(item) => t("crm.mailboxes.editNamed", { name: item.name })}
      form={({ item, onDone, onCancel }) => <MailboxForm item={item} onDone={onDone} onCancel={onCancel} />}
      remove={{
        label: t("crm.remove"),
        title: (item) => t("crm.mailboxes.removeTitle", { name: item.name }),
        detail: t("crm.mailboxes.removeDetail"),
        run: (item) => client.delete("/api/v1/crm/mailboxes/{mailboxId}", { path: { mailboxId: item.id } }),
      }}
    />
  );
}

function MailboxForm(props: {
  readonly item: Mailbox | undefined;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const { item } = props;
  const specs: readonly FieldSpec[] = [
    { name: "name", label: t("crm.field.name"), required: true, maxLength: 100 },
    { name: "host", label: t("crm.mailboxes.host"), required: true, maxLength: 200 },
    { name: "port", label: t("crm.mailboxes.port"), type: "integer", required: true },
    { name: "userName", label: t("crm.mailboxes.user"), required: true, maxLength: 200 },
    { name: "folders", label: t("crm.mailboxes.folders"), help: t("crm.mailboxes.foldersHelp") },
    ...(item === undefined
      ? []
      : ([{ name: "active", label: t("crm.state.active"), type: "checkbox" }] as const)),
  ];
  const initialActive = yes(item?.status !== "paused" && item?.status !== "failed");
  const folders = (values: Readonly<Record<string, string>>): string[] =>
    (values.folders ?? "")
      .split(",")
      .map((folder) => folder.trim())
      .filter((folder) => folder !== "");
  return (
    <AdminForm
      prefix="mailbox"
      specs={specs}
      create={item === undefined}
      secret={{
        name: "password",
        label: t("crm.mailboxes.password"),
        help: item === undefined ? undefined : t("crm.mailboxes.passwordKeep"),
      }}
      initial={{
        name: item?.name ?? "",
        host: item?.host ?? "",
        port: item === undefined ? "993" : String(item.port),
        userName: item?.userName ?? "",
        folders: (item?.folders ?? ["INBOX"]).join(", "),
        active: initialActive,
        password: "",
      }}
      submit={(values, key) =>
        item === undefined
          ? client.post("/api/v1/crm/mailboxes", {
              body: {
                name: text(values, "name"),
                host: text(values, "host"),
                port: integerOrNull(values.port) as number | null,
                userName: text(values, "userName"),
                password: values.password ?? "",
                folders: folders(values),
              },
              headers: { "Idempotency-Key": key },
            })
          : client.patch("/api/v1/crm/mailboxes/{mailboxId}", {
              path: { mailboxId: item.id },
              body: {
                name: text(values, "name"),
                host: text(values, "host"),
                port: integerOrNull(values.port) as number | null,
                userName: text(values, "userName"),
                password: (values.password ?? "") === "" ? null : (values.password ?? ""),
                folders: folders(values),
                // Only a changed checkbox is sent: active=true would turn a failed mailbox on again, and a form that only changed the host must not do that.
                active: values.active === initialActive ? null : values.active === "true",
              },
              headers: { "If-Match": ifMatch(item), "Idempotency-Key": key },
            })
      }
      onDone={props.onDone}
      onCancel={props.onCancel}
    />
  );
}

/** The kinds of rule the page creates; the backend refuses a kind it does not know. */
export const ruleKinds = ["score", "assign", "stage", "nurture"] as const;

/**
 * The rules in the order they are evaluated: score, assign, stage and nurture. The condition and the action of a rule are JSON as the API describes them (the page checks that it is JSON; the backend checks what it means), so every shape the backend knows can be written. A rule the
 * module switched off shows why. `Crm.Rules.Manage`.
 */
export function RulesPage(): ReactNode {
  const t = useT();
  const client = useClient();
  return (
    <AdminPage<Rule>
      title={t("crm.rules.title")}
      description={t("crm.rules.description")}
      permission="Crm.Rules.Manage"
      addLabel={t("crm.rules.add")}
      editTitle={t("crm.rules.edit")}
      none={t("crm.rules.none")}
      deps={[client]}
      load={(signal) => client.get("/api/v1/crm/rules", { signal })}
      columns={[
        { header: t("crm.rules.order"), cell: (item) => item.sortOrder },
        { header: t("crm.field.name"), cell: (item) => item.name },
        { header: t("crm.stage.kind"), cell: (item) => t(`crm.rules.kind.${item.kind}`) },
        {
          header: t("crm.field.state"),
          cell: (item) => (
            <Stack>
              <Badge variant={item.enabled ? "success" : "outline"}>
                {item.enabled ? t("crm.state.active") : t("crm.state.inactive")}
              </Badge>
              {item.disabledReason === null ? null : <Text tone="muted">{item.disabledReason}</Text>}
            </Stack>
          ),
        },
      ]}
      editLabel={(item) => t("crm.rules.editNamed", { name: item.name })}
      form={({ item, onDone, onCancel }) => <RuleForm item={item} onDone={onDone} onCancel={onCancel} />}
    />
  );
}

const parse = (
  source: string | null,
): { readonly ok: true; readonly value: unknown } | { readonly ok: false } => {
  if (source === null) {
    return { ok: false };
  }
  try {
    return { ok: true, value: JSON.parse(source) as unknown };
  } catch {
    return { ok: false };
  }
};

function RuleForm(props: {
  readonly item: Rule | undefined;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const { item } = props;
  const [json, setJson] = useState<string | undefined>(undefined);
  const specs: readonly FieldSpec[] = [
    { name: "name", label: t("crm.field.name"), required: true, maxLength: 100 },
    ...(item === undefined
      ? ([
          {
            name: "kind",
            label: t("crm.stage.kind"),
            type: "select",
            required: true,
            options: ruleKinds.map((kind) => ({ value: kind, label: t(`crm.rules.kind.${kind}`) })),
          },
        ] as const)
      : []),
    { name: "sortOrder", label: t("crm.rules.order"), type: "integer" },
    {
      name: "condition",
      label: t("crm.rules.condition"),
      type: "textarea",
      required: true,
      help: t("crm.rules.conditionHelp"),
    },
    {
      name: "action",
      label: t("crm.rules.action"),
      type: "textarea",
      required: true,
      help: t("crm.rules.actionHelp"),
    },
    { name: "enabled", label: t("crm.rules.enabled"), type: "checkbox" },
  ];
  return (
    <Stack>
      {json === undefined ? null : <Text role="alert">{json}</Text>}
      <AdminForm
        prefix="rule"
        specs={specs}
        create={item === undefined}
        initial={{
          name: item?.name ?? "",
          kind: item?.kind ?? "score",
          sortOrder: item === undefined ? "" : String(item.sortOrder),
          condition: item === undefined ? "" : JSON.stringify(item.condition, null, 2),
          action: item === undefined ? "" : JSON.stringify(item.action, null, 2),
          enabled: yes(item?.enabled ?? true),
        }}
        validate={(values) => {
          const good = parse(text(values, "condition")).ok && parse(text(values, "action")).ok;
          setJson(good ? undefined : t("crm.rules.notJson"));
          return good;
        }}
        submit={(values, key) => {
          const condition = parse(text(values, "condition"));
          const action = parse(text(values, "action"));
          const body = {
            name: text(values, "name"),
            sortOrder: integerOrNull(values.sortOrder) as number | null,
            enabled: values.enabled === "true",
            condition: condition.ok ? condition.value : null,
            action: action.ok ? action.value : null,
          };
          return item === undefined
            ? client.post("/api/v1/crm/rules", {
                body: { ...body, kind: text(values, "kind") },
                headers: { "Idempotency-Key": key },
              })
            : client.patch("/api/v1/crm/rules/{ruleId}", {
                path: { ruleId: item.id },
                body,
                headers: { "If-Match": ifMatch(item), "Idempotency-Key": key },
              });
        }}
        onDone={props.onDone}
        onCancel={props.onCancel}
      />
    </Stack>
  );
}

/**
 * Consent and suppression: the consent records of one address (given and withdrawn, with _Record consent_ and _Withdraw_) and the addresses that get no message that is not one-to-one, with _Add_ and _Remove_. Reading needs `Crm.Consent.Read`; changes `Crm.Consent.Manage`.
 */
export function ConsentPage(): ReactNode {
  const t = useT();
  return (
    <Stack>
      <Heading level={1}>{t("crm.consent.title")}</Heading>
      <Text tone="muted">{t("crm.consent.description")}</Text>
      <ConsentLookup />
      <SuppressionList />
    </Stack>
  );
}

function ConsentLookup(): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const [typed, setTyped] = useState("");
  const [address, setAddress] = useState("");
  const records = useResource(
    (signal) =>
      address === ""
        ? Promise.resolve({ items: [] })
        : client.get("/api/v1/crm/consent", { query: { address }, signal }),
    [client, address],
  );
  const change = useChange();
  const [adding, setAdding] = useState(false);
  const withdraw = (purpose: string): void => {
    void change
      .run(() => client.post("/api/v1/crm/consent/actions/withdraw", { body: { address, purpose } }))
      .then((done) => {
        if (done !== undefined) {
          records.reload();
        }
      });
  };
  return (
    <Stack>
      <Heading level={2}>{t("crm.consent.records")}</Heading>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setAddress(typed.trim());
        }}
      >
        <Inline>
          <label>
            <span>{t("crm.consent.address")}</span>
            <input
              type="email"
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
          </label>
          <Button type="submit">{t("crm.consent.look")}</Button>
          <Allowed permission="Crm.Consent.Manage">
            <Button
              variant="outline"
              disabled={address === ""}
              onClick={() => {
                setAdding(true);
              }}
            >
              {t("crm.consent.record")}
            </Button>
          </Allowed>
        </Inline>
      </form>
      {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
      {records.result.state === "loading" ? <Spinner label={t("crm.loading")} /> : null}
      {records.result.state === "failed" ? (
        <ProblemAlert problem={records.result.problem} onRetry={records.reload} />
      ) : null}
      {records.result.state === "done" && address !== "" && records.result.value.items.length === 0 ? (
        <Text tone="muted">{t("crm.consent.none")}</Text>
      ) : null}
      {records.result.state === "done"
        ? records.result.value.items.map((record) => (
            <Inline key={record.id}>
              <Text>
                {record.purpose} · {record.basis} · {dateTime(record.givenAt)}
              </Text>
              {record.withdrawnAt === null ? (
                <Allowed permission="Crm.Consent.Manage">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={t("crm.consent.withdrawNamed", { purpose: record.purpose })}
                    onClick={() => {
                      withdraw(record.purpose);
                    }}
                  >
                    {t("crm.consent.withdraw")}
                  </Button>
                </Allowed>
              ) : (
                <Badge variant="outline">
                  {t("crm.consent.withdrawn", { at: dateTime(record.withdrawnAt) })}
                </Badge>
              )}
            </Inline>
          ))
        : null}
      {adding ? (
        <ConsentForm
          address={address}
          onDone={() => {
            setAdding(false);
            records.reload();
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      ) : null}
    </Stack>
  );
}

function ConsentForm(props: {
  readonly address: string;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const specs: readonly FieldSpec[] = [
    { name: "purpose", label: t("crm.consent.purpose"), required: true, maxLength: 100 },
    {
      name: "basis",
      label: t("crm.consent.basis"),
      required: true,
      maxLength: 100,
      help: t("crm.consent.basisHelp"),
    },
    { name: "source", label: t("crm.consent.source"), maxLength: 200 },
  ];
  return (
    <AdminForm
      prefix="consent"
      specs={specs}
      create
      initial={{ purpose: "", basis: "", source: "" }}
      submit={(values, key) =>
        client.post("/api/v1/crm/consent", {
          body: {
            address: props.address,
            purpose: text(values, "purpose"),
            basis: text(values, "basis"),
            givenAt: null,
            source: text(values, "source"),
          },
          headers: { "Idempotency-Key": key },
        })
      }
      onDone={props.onDone}
      onCancel={props.onCancel}
    />
  );
}

function SuppressionList(): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  return (
    <AdminPage<Suppression>
      title={t("crm.suppressions.title")}
      description={t("crm.suppressions.description")}
      permission="Crm.Consent.Manage"
      addLabel={t("crm.suppressions.add")}
      editTitle={t("crm.suppressions.add")}
      editable={false}
      none={t("crm.suppressions.none")}
      deps={[client]}
      load={(signal) => client.get("/api/v1/crm/suppressions", { query: { limit: 100 }, signal })}
      columns={[
        { header: t("crm.consent.address"), cell: (item) => item.address },
        { header: t("crm.suppressions.reason"), cell: (item) => item.reason },
        { header: t("crm.suppressions.added"), cell: (item) => dateTime(item.addedAt) },
      ]}
      editLabel={(item) => item.address}
      form={({ onDone, onCancel }) => <SuppressionForm onDone={onDone} onCancel={onCancel} />}
      remove={{
        label: t("crm.remove"),
        title: (item) => t("crm.suppressions.removeTitle", { address: item.address }),
        detail: t("crm.suppressions.removeDetail"),
        run: (item) =>
          client.delete("/api/v1/crm/suppressions/{suppressionId}", { path: { suppressionId: item.id } }),
      }}
    />
  );
}

function SuppressionForm(props: { readonly onDone: () => void; readonly onCancel: () => void }): ReactNode {
  const t = useT();
  const client = useClient();
  const specs: readonly FieldSpec[] = [
    { name: "address", label: t("crm.consent.address"), type: "email", required: true, maxLength: 320 },
    { name: "reason", label: t("crm.suppressions.reason"), required: true, maxLength: 200 },
  ];
  return (
    <AdminForm
      prefix="suppression"
      specs={specs}
      create
      initial={{ address: "", reason: "" }}
      submit={(values, key) =>
        client.post("/api/v1/crm/suppressions", {
          body: { address: text(values, "address"), reason: text(values, "reason") },
          headers: { "Idempotency-Key": key },
        })
      }
      onDone={props.onDone}
      onCancel={props.onCancel}
    />
  );
}
