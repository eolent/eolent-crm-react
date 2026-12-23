import { useState } from "react";
import type { ReactNode } from "react";
import { Allowed } from "@eolent/core/react";
import { ProblemAlert, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Badge, Button, Input, Inline, Spinner, Stack, Text } from "@eolent/ui";
import { useClient } from "./client.tsx";

/** The tags of a record: the labels and a box to add one (up to 50 per record, the backend counts). A tag is removed with its own button (`label` query parameter). */
export function RecordTags(props: {
  readonly recordKind: "lead" | "opportunity" | "person" | "company";
  readonly recordId: string;
  readonly readOnly: boolean;
  /** The permission that changes the tags (default `Crm.Leads.Update`). */
  readonly permission?: string;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const [label, setLabel] = useState("");
  const tags = useResource(
    (signal) =>
      client.get("/api/v1/crm/tags/{recordKind}/{recordId}", {
        path: { recordKind: props.recordKind, recordId: props.recordId },
        signal,
      }),
    [client, props.recordId],
  );
  if (tags.result.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (tags.result.state === "failed") {
    return <ProblemAlert problem={tags.result.problem} onRetry={tags.reload} />;
  }
  const items = tags.result.value.tags;
  return (
    <Stack>
      {items.length === 0 ? (
        <Text tone="muted">{t("crm.tags.none")}</Text>
      ) : (
        <Inline>
          {items.map((tag) => (
            <Inline key={tag}>
              <Badge>{tag}</Badge>
              {props.readOnly ? null : (
                <Allowed permission={props.permission ?? "Crm.Leads.Update"}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("crm.tags.remove", { tag })}
                    disabled={change.pending}
                    onClick={() => {
                      void change
                        .run(
                          () =>
                            client.delete("/api/v1/crm/tags/{recordKind}/{recordId}", {
                              path: { recordKind: props.recordKind, recordId: props.recordId },
                              query: { label: tag },
                            }),
                          { failure: "toast" },
                        )
                        .then((result) => {
                          if (result !== undefined) {
                            tags.reload();
                          }
                        });
                    }}
                  >
                    ×
                  </Button>
                </Allowed>
              )}
            </Inline>
          ))}
        </Inline>
      )}
      {props.readOnly ? null : (
        <Allowed permission={props.permission ?? "Crm.Leads.Update"}>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const value = label.trim();
              if (value === "") {
                return;
              }
              void change
                .run(
                  () =>
                    client.post("/api/v1/crm/tags/{recordKind}/{recordId}", {
                      path: { recordKind: props.recordKind, recordId: props.recordId },
                      body: { label: value },
                    }),
                  { failure: "toast" },
                )
                .then((result) => {
                  if (result !== undefined) {
                    setLabel("");
                    tags.reload();
                  }
                });
            }}
          >
            <Inline>
              <Input
                aria-label={t("crm.tags.add")}
                placeholder={t("crm.tags.add")}
                maxLength={50}
                value={label}
                onChange={(event) => {
                  setLabel(event.target.value);
                }}
              />
              <Button type="submit" variant="outline" disabled={change.pending}>
                {t("crm.tags.addButton")}
              </Button>
            </Inline>
          </form>
        </Allowed>
      )}
    </Stack>
  );
}
