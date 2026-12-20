import { useState } from "react";
import type { ReactNode } from "react";
import { Allowed, usePermission } from "@eolent/core/react";
import { ProblemAlert, useDateTime, useT } from "@eolent/shell";
import { useList } from "@eolent/shell/data";
import { Badge, Button, EmptyState, Inline, LoadMore, Spinner, Stack, Text } from "@eolent/ui";
import { ActivityDialog, ActivityView } from "./activities.tsx";
import { useClient } from "./client.tsx";
import { recordFilter } from "./record.ts";
import type { RecordRef, TimelineItem } from "./record.ts";

/**
 * The timeline of a record, newest first: its activities, and for a lead its status changes and for a deal its stage changes. Put it on the page of any record: a lead, person, company or deal of the CRM, or a record of another module
 * (`{ kind: "external", module, entityType, entityId }`). Without the permission `Crm.Activities.Read` it shows nothing and reads nothing (the CRM is an optional dependency of the module that shows it). _Log an activity_ shows with
 * `Crm.Activities.Create`; an activity opens to be marked done, reopened or deleted.
 */
export function CrmTimeline(props: { readonly record: RecordRef }): ReactNode {
  const allowed = usePermission("Crm.Activities.Read");
  if (!allowed) {
    return null;
  }
  return <TimelineBody record={props.record} />;
}

function describe(item: TimelineItem, t: ReturnType<typeof useT>): string {
  switch (item.type) {
    case "activity":
      return `${t(`crm.activity.kind.${item.kind ?? "note"}`)}: ${item.subject ?? ""}`;
    case "leadStatus":
      return t("crm.timeline.leadStatus", {
        from: item.from === null ? "" : t(`crm.status.${item.from}`),
        to: t(`crm.status.${item.to ?? "new"}`),
      });
    case "opportunityStage":
      return t("crm.timeline.opportunityStage");
    case "signal":
      return t("crm.timeline.signal", { kind: item.kind ?? "" });
    default:
      return item.type;
  }
}

function TimelineBody(props: { readonly record: RecordRef }): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const key = recordFilter(props.record);
  const list = useList(
    (cursor, signal) =>
      client.get("/api/v1/crm/timeline", {
        query: { limit: 25, ...(cursor === undefined ? {} : { cursor }) },
        filter: { record: key },
        signal,
      }),
    [client, key],
  );
  const [logging, setLogging] = useState(false);
  const [viewing, setViewing] = useState<string | undefined>(undefined);
  return (
    <Stack>
      <Inline>
        <Allowed permission="Crm.Activities.Create">
          <Button
            variant="outline"
            onClick={() => {
              setLogging(true);
            }}
          >
            {t("crm.activity.new")}
          </Button>
        </Allowed>
      </Inline>
      {list.problem === undefined ? null : <ProblemAlert problem={list.problem} onRetry={list.reload} />}
      {list.loading && list.items.length === 0 ? <Spinner label={t("crm.loading")} /> : null}
      {!list.loading && list.problem === undefined && list.items.length === 0 ? (
        <EmptyState>{t("crm.timeline.none")}</EmptyState>
      ) : (
        <ul>
          {list.items.map((item) => (
            <li key={`${item.type}:${item.id}`}>
              <Text tone="muted">{dateTime(item.at)}</Text>{" "}
              {item.type === "activity" ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setViewing(item.id);
                  }}
                >
                  {describe(item, t)}
                </Button>
              ) : (
                <Badge>{describe(item, t)}</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
      <LoadMore
        hasMore={list.hasMore}
        loading={list.loading}
        onMore={list.more}
        label={t("crm.more")}
        loadingLabel={t("crm.loading")}
      />
      <ActivityDialog
        open={logging}
        record={props.record}
        onClose={() => {
          setLogging(false);
        }}
        onCreated={() => {
          setLogging(false);
          list.reload();
        }}
      />
      <ActivityView
        open={viewing !== undefined}
        id={viewing}
        onClose={() => {
          setViewing(undefined);
        }}
        onChanged={list.reload}
      />
    </Stack>
  );
}
