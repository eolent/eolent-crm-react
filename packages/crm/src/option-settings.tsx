import { useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed } from "@eolent/core/react";
import { ProblemAlert, useSearchState, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import {
  Badge,
  Button,
  Dialog,
  Heading,
  Inline,
  Select,
  Spinner,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
} from "@eolent/ui";
import { useClient } from "./client.tsx";
import type { OptionKind } from "./options.ts";
import type { OptionValue } from "./types.ts";

/** The five option lists of the tenant (PRD OL1), in the order the page offers them. */
export const optionKinds: readonly OptionKind[] = [
  "lead-source",
  "lifecycle-stage",
  "disqualify-reason",
  "lost-reason",
  "signal-kind",
];

const languages = ["en", "cs"] as const;

/**
 * The option lists of the tenant: lead sources, lifecycle stages, disqualification reasons, lost reasons and signal kinds. A value has a code (kept) and a name per language, a position and an active flag; one in use is deactivated, never
 * removed. `Crm.Options.Manage` changes them. A deactivated value stays on the page, marked, and can be turned on again.
 */
export function OptionsPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const [{ kind: chosen }, setSearch] = useSearchState({ kind: "lead-source" });
  const kind = optionKinds.find((candidate) => candidate === chosen) ?? "lead-source";
  const values = useResource(
    (signal) =>
      client.get("/api/v1/crm/options/{kind}", { path: { kind }, query: { includeInactive: true }, signal }),
    [client, kind],
  );
  const [editing, setEditing] = useState<OptionValue | "new" | undefined>(undefined);
  const items = values.result.state === "done" ? values.result.value.items : [];
  return (
    <Stack>
      <Heading level={1}>{t("crm.options.title")}</Heading>
      <Text tone="muted">{t("crm.options.description")}</Text>
      <Inline>
        <Select
          aria-label={t("crm.options.list")}
          value={kind}
          onChange={(event) => {
            setSearch({ kind: event.target.value });
          }}
        >
          {optionKinds.map((candidate) => (
            <option key={candidate} value={candidate}>
              {t(`crm.options.kind.${candidate}`)}
            </option>
          ))}
        </Select>
        <Allowed permission="Crm.Options.Manage">
          <Button
            onClick={() => {
              setEditing("new");
            }}
          >
            {t("crm.options.add")}
          </Button>
        </Allowed>
      </Inline>
      {values.result.state === "loading" ? <Spinner label={t("crm.loading")} /> : null}
      {values.result.state === "failed" ? (
        <ProblemAlert problem={values.result.problem} onRetry={values.reload} />
      ) : null}
      {values.result.state === "done" ? (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>{t("crm.options.code")}</TableHeader>
              {languages.map((language) => (
                <TableHeader key={language}>{t(`crm.options.name.${language}`)}</TableHeader>
              ))}
              <TableHeader>{t("crm.options.position")}</TableHeader>
              <TableHeader>{t("crm.field.state")}</TableHeader>
              <TableHeader>{t("crm.options.actions")}</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => {
              const names = item.names as Readonly<Record<string, string | undefined>>;
              return (
                <TableRow key={item.id}>
                  <TableCell>{item.code}</TableCell>
                  {languages.map((language) => (
                    <TableCell key={language}>{names[language] ?? ""}</TableCell>
                  ))}
                  <TableCell>{item.position}</TableCell>
                  <TableCell>
                    <Badge variant={item.active ? "success" : "outline"}>
                      {item.active ? t("crm.state.active") : t("crm.state.inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Allowed permission="Crm.Options.Manage">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t("crm.options.edit", { code: item.code })}
                        onClick={() => {
                          setEditing(item);
                        }}
                      >
                        {t("crm.stage.editButton")}
                      </Button>
                    </Allowed>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : null}
      <Dialog
        open={editing !== undefined}
        title={editing === "new" ? t("crm.options.add") : t("crm.options.editTitle")}
        onClose={() => {
          setEditing(undefined);
        }}
      >
        {editing === undefined ? null : (
          <OptionForm
            key={editing === "new" ? "new" : editing.id}
            kind={kind}
            value={editing === "new" ? undefined : editing}
            onCancel={() => {
              setEditing(undefined);
            }}
            onDone={() => {
              setEditing(undefined);
              values.reload();
            }}
          />
        )}
      </Dialog>
    </Stack>
  );
}

function OptionForm(props: {
  readonly kind: OptionKind;
  readonly value: OptionValue | undefined;
  readonly onCancel: () => void;
  readonly onDone: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const { value } = props;
  const existing = (value?.names ?? {}) as Readonly<Record<string, string | undefined>>;
  const specs: readonly FieldSpec[] = [
    ...(value === undefined
      ? ([
          {
            name: "code",
            label: t("crm.options.code"),
            required: true,
            maxLength: 50,
            help: t("crm.options.codeHelp"),
          },
        ] as const)
      : []),
    ...languages.map((language) => ({
      name: `name_${language}`,
      label: t(`crm.options.name.${language}`),
      required: language === "en",
      maxLength: 100,
    })),
    { name: "position", label: t("crm.options.position"), type: "integer" },
  ];
  const validation = useValidation(specs);
  const [values, setValues] = useState<Values>({
    code: "",
    name_en: existing.en ?? "",
    name_cs: existing.cs ?? "",
    position: value === undefined ? "" : String(value.position),
  });
  const names = (): Record<string, string> => {
    const all: Record<string, string> = {};
    for (const language of languages) {
      const text = (values[`name_${language}`] ?? "").trim();
      if (text !== "") {
        all[language] = text;
      }
    }
    return all;
  };
  const position = (values.position ?? "").trim() === "" ? null : Number(values.position);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check(values)) {
          return;
        }
        const call =
          value === undefined
            ? (key: string) =>
                client.post("/api/v1/crm/options/{kind}", {
                  path: { kind: props.kind },
                  body: { code: (values.code ?? "").trim(), names: names(), position },
                  headers: { "Idempotency-Key": key },
                })
            : (key: string) =>
                client.patch("/api/v1/crm/option-values/{optionId}", {
                  path: { optionId: value.id },
                  body: { names: names(), position, active: null },
                  headers: { "If-Match": ifMatch(value), "Idempotency-Key": key },
                });
        void change.run(call, { create: value === undefined }).then((done) => {
          if (done !== undefined) {
            props.onDone();
          }
        });
      }}
    >
      <Stack>
        <Fields
          prefix="option"
          specs={specs}
          values={values}
          errors={{ ...validation.errors, ...change.fields }}
          disabled={change.pending}
          onChange={(name, text) => {
            const next = { ...values, [name]: text };
            setValues(next);
            validation.edit(name, next);
          }}
        />
        {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        <FormActions>
          {value === undefined ? null : (
            <Button
              variant="outline"
              disabled={change.pending}
              onClick={() => {
                void change
                  .run((key) =>
                    client.patch("/api/v1/crm/option-values/{optionId}", {
                      path: { optionId: value.id },
                      body: { names: null, position: null, active: !value.active },
                      headers: { "If-Match": ifMatch(value), "Idempotency-Key": key },
                    }),
                  )
                  .then((done) => {
                    if (done !== undefined) {
                      props.onDone();
                    }
                  });
              }}
            >
              {value.active ? t("crm.options.deactivate") : t("crm.options.activate")}
            </Button>
          )}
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
