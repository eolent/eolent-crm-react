import { useState } from "react";
import type { ReactNode } from "react";
import { ProblemAlert, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import {
  Button,
  ConfirmDialog,
  Dialog,
  FormField,
  Heading,
  Inline,
  Input,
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
import { Allowed } from "@eolent/core/react";

/** A column of an admin table. */
export interface AdminColumn<T> {
  readonly header: string;
  readonly cell: (item: T) => ReactNode;
}

/** What a form of an admin page is given. */
export interface AdminFormProps<T> {
  readonly item: T | undefined;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}

/**
 * The shape of the settings pages of the module: a title, a table of what the backend lists, _Add_ and _Edit_ in a dialog with the page's own form, and an optional _Remove_ after a question. Changes need `permission`; the table is shown to
 * whoever the route lets in.
 */
export function AdminPage<T extends { readonly id: string }>(props: {
  readonly title: string;
  readonly description: string;
  readonly permission: string;
  readonly addLabel: string | undefined;
  readonly editTitle: string;
  readonly load: (signal: AbortSignal) => Promise<{ readonly items: readonly T[] }>;
  readonly deps: readonly unknown[];
  readonly columns: readonly AdminColumn<T>[];
  readonly form: (form: AdminFormProps<T>) => ReactNode;
  readonly editLabel: (item: T) => string;
  readonly remove?: {
    readonly label: string;
    readonly title: (item: T) => string;
    readonly detail: string;
    readonly run: (item: T, key: string) => Promise<unknown>;
  };
  readonly above?: ReactNode;
  /** False for a list whose rows are only added and removed (no _Edit_ button). Default true. */
  readonly editable?: boolean;
  readonly none: string;
}): ReactNode {
  const t = useT();
  const list = useResource(props.load, props.deps);
  const [editing, setEditing] = useState<T | "new" | undefined>(undefined);
  const [removing, setRemoving] = useState<T | undefined>(undefined);
  const change = useChange();
  const items = list.result.state === "done" ? list.result.value.items : [];
  return (
    <Stack>
      <Heading level={1}>{props.title}</Heading>
      <Text tone="muted">{props.description}</Text>
      {props.above}
      {props.addLabel === undefined ? null : (
        <Inline>
          <Allowed permission={props.permission}>
            <Button
              onClick={() => {
                setEditing("new");
              }}
            >
              {props.addLabel}
            </Button>
          </Allowed>
        </Inline>
      )}
      {list.result.state === "loading" ? <Spinner label={t("crm.loading")} /> : null}
      {list.result.state === "failed" ? (
        <ProblemAlert problem={list.result.problem} onRetry={list.reload} />
      ) : null}
      {list.result.state === "done" && items.length === 0 ? <Text tone="muted">{props.none}</Text> : null}
      {list.result.state === "done" && items.length > 0 ? (
        <Table>
          <TableHead>
            <TableRow>
              {props.columns.map((column) => (
                <TableHeader key={column.header}>{column.header}</TableHeader>
              ))}
              <TableHeader>{t("crm.options.actions")}</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                {props.columns.map((column) => (
                  <TableCell key={column.header}>{column.cell(item)}</TableCell>
                ))}
                <TableCell>
                  <Allowed permission={props.permission}>
                    <Inline>
                      {props.editable === false ? null : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={props.editLabel(item)}
                          onClick={() => {
                            setEditing(item);
                          }}
                        >
                          {t("crm.stage.editButton")}
                        </Button>
                      )}
                      {props.remove === undefined ? null : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={props.remove.title(item)}
                          onClick={() => {
                            setRemoving(item);
                          }}
                        >
                          {props.remove.label}
                        </Button>
                      )}
                    </Inline>
                  </Allowed>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
      <Dialog
        open={editing !== undefined}
        title={editing === "new" ? (props.addLabel ?? props.editTitle) : props.editTitle}
        onClose={() => {
          setEditing(undefined);
        }}
      >
        {editing === undefined
          ? null
          : props.form({
              item: editing === "new" ? undefined : editing,
              onCancel: () => {
                setEditing(undefined);
              },
              onDone: () => {
                setEditing(undefined);
                list.reload();
              },
            })}
      </Dialog>
      {props.remove === undefined ? null : (
        <ConfirmDialog
          open={removing !== undefined}
          title={removing === undefined ? "" : props.remove.title(removing)}
          confirmLabel={props.remove.label}
          cancelLabel={t("crm.cancel")}
          destructive
          pending={change.pending}
          onCancel={() => {
            setRemoving(undefined);
          }}
          onConfirm={() => {
            const target = removing;
            const remove = props.remove;
            if (target === undefined || remove === undefined) {
              return;
            }
            void change
              .run((key) => remove.run(target, key))
              .then((done) => {
                if (done !== undefined) {
                  setRemoving(undefined);
                  list.reload();
                }
              });
          }}
        >
          <Text>{props.remove.detail}</Text>
          {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        </ConfirmDialog>
      )}
    </Stack>
  );
}

/**
 * The form of an admin page: its fields, validated, and a submit that runs the page's call through `useChange` (the backend's refusals land under the field they name). `submit` returns the call; `onDone` runs when it was accepted.
 */
export function AdminForm(props: {
  readonly prefix: string;
  readonly specs: readonly FieldSpec[];
  readonly initial: Values;
  readonly create: boolean;
  readonly submit: (values: Values, key: string) => Promise<unknown>;
  readonly onDone: () => void;
  readonly onCancel: () => void;
  readonly extraActions?: ReactNode;
  /** A check the form makes besides the fields' own; false keeps the form open (the check shows its own message). */
  readonly validate?: (values: Values) => boolean;
  /** A field whose text is never shown back (a password): it is kept in `values` under `name` and typed in a password box. */
  readonly secret?: { readonly name: string; readonly label: string; readonly help?: string | undefined };
}): ReactNode {
  const t = useT();
  const change = useChange();
  const validation = useValidation(props.specs);
  const [values, setValues] = useState<Values>(props.initial);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check(values) || props.validate?.(values) === false) {
          return;
        }
        void change
          .run((key) => props.submit(values, key), { create: props.create })
          .then((done) => {
            if (done !== undefined) {
              props.onDone();
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix={props.prefix}
          specs={props.specs}
          values={values}
          errors={{ ...validation.errors, ...change.fields }}
          disabled={change.pending}
          onChange={(name, text) => {
            const next = { ...values, [name]: text };
            setValues(next);
            validation.edit(name, next);
          }}
        />
        {props.secret === undefined ? null : (
          <FormField
            htmlFor={`${props.prefix}-${props.secret.name}`}
            label={props.secret.label}
            help={props.secret.help}
            error={change.fields[props.secret.name]}
          >
            <Input
              id={`${props.prefix}-${props.secret.name}`}
              type="password"
              autoComplete="new-password"
              value={values[props.secret.name] ?? ""}
              disabled={change.pending}
              onChange={(event) => {
                setValues({ ...values, [props.secret?.name ?? ""]: event.target.value });
              }}
            />
          </FormField>
        )}
        {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        <FormActions>
          {props.extraActions}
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

/** A value of a form as the text it holds, or null when it is empty. */
export const text = (values: Values, name: string): string | null => {
  const value = (values[name] ?? "").trim();
  return value === "" ? null : value;
};
