import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { ProblemAlert, RecordLink, useCulture, useDateTime, useSearchState, useT } from "@eolent/shell";
import { useResource } from "@eolent/shell/data";
import {
  Heading,
  Inline,
  Input,
  Label,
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
import { useOptions } from "./options.ts";
import { usePipelines } from "./pipelines.ts";
import { isGuid } from "./record.ts";
import { useAmount } from "./opportunities.tsx";

/** The six reports of the module (PRD Q2 to Q7), in the order the page offers them. */
export const reportKinds = ["pipeline", "sales", "conversion", "activity", "stale", "funnel"] as const;
/** One of the reports. */
export type ReportKind = (typeof reportKinds)[number];

interface Filters {
  readonly from: string;
  readonly to: string;
  readonly ownerId: string | undefined;
  readonly pipelineId: string | undefined;
  readonly source: string | undefined;
}

const day = (date: Date): string => date.toISOString().slice(0, 10);

const initialFilters = (): Filters => {
  const now = new Date();
  const start = new Date(now.getTime() - 89 * 86_400_000);
  return { from: day(start), to: day(now), ownerId: undefined, pipelineId: undefined, source: undefined };
};

/** Which filters each report takes (the backend refuses any other). */
const takes: Record<
  ReportKind,
  { readonly range: boolean; readonly pipeline: boolean; readonly source: boolean }
> = {
  pipeline: { range: true, pipeline: true, source: true },
  sales: { range: true, pipeline: true, source: true },
  conversion: { range: true, pipeline: false, source: true },
  activity: { range: true, pipeline: false, source: false },
  stale: { range: false, pipeline: true, source: true },
  funnel: { range: true, pipeline: false, source: false },
};

/**
 * The reports (`Crm.Reports.Read`): pipeline, sales, conversion by source, activity, stale deals and the lifecycle funnel. The page offers the filters each report takes (range, owner, pipeline, source), keeps the choice of report in the address (`?report=`) and reads
 * the report again when a filter changes. The owner is the owner's id, as everywhere in the module until the backend has a user lookup.
 */
export function ReportsPage(): ReactNode {
  const t = useT();
  const pipelines = usePipelines();
  const sources = useOptions("lead-source");
  const [{ report: chosen }, setSearch] = useSearchState({ report: "pipeline" });
  const kind = reportKinds.find((candidate) => candidate === chosen) ?? "pipeline";
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const use = takes[kind];
  const owner =
    filters.ownerId !== undefined && !isGuid(filters.ownerId) ? t("crm.reports.ownerInvalid") : undefined;
  const range =
    use.range && (filters.from === "" || filters.to === "" || filters.from > filters.to)
      ? t("crm.reports.rangeInvalid")
      : undefined;
  return (
    <Stack>
      <Heading level={1}>{t("crm.reports.title")}</Heading>
      <Text tone="muted">{t("crm.reports.description")}</Text>
      <Inline>
        <Label htmlFor="report-kind">{t("crm.reports.report")}</Label>
        <Select
          id="report-kind"
          value={kind}
          onChange={(event) => {
            setSearch({ report: event.target.value });
          }}
        >
          {reportKinds.map((candidate) => (
            <option key={candidate} value={candidate}>
              {t(`crm.reports.kind.${candidate}`)}
            </option>
          ))}
        </Select>
        {use.range ? (
          <>
            <Label htmlFor="report-from">{t("crm.reports.from")}</Label>
            <Input
              id="report-from"
              type="date"
              value={filters.from}
              onChange={(event) => {
                setFilters({ ...filters, from: event.target.value });
              }}
            />
            <Label htmlFor="report-to">{t("crm.reports.to")}</Label>
            <Input
              id="report-to"
              type="date"
              value={filters.to}
              onChange={(event) => {
                setFilters({ ...filters, to: event.target.value });
              }}
            />
          </>
        ) : null}
        <Label htmlFor="report-owner">{t("crm.field.owner")}</Label>
        <Input
          id="report-owner"
          value={filters.ownerId ?? ""}
          aria-invalid={owner === undefined ? undefined : true}
          onChange={(event) => {
            const value = event.target.value.trim();
            setFilters({ ...filters, ownerId: value === "" ? undefined : value });
          }}
        />
        {use.pipeline ? (
          <>
            <Label htmlFor="report-pipeline">{t("crm.field.pipeline")}</Label>
            <Select
              id="report-pipeline"
              value={filters.pipelineId ?? ""}
              onChange={(event) => {
                setFilters({
                  ...filters,
                  pipelineId: event.target.value === "" ? undefined : event.target.value,
                });
              }}
            >
              <option value="">{t("crm.reports.any")}</option>
              {pipelines.pipelines.map((pipeline) => (
                <option key={pipeline.id} value={pipeline.id}>
                  {pipeline.name}
                </option>
              ))}
            </Select>
          </>
        ) : null}
        {use.source ? (
          <>
            <Label htmlFor="report-source">{t("crm.field.source")}</Label>
            <Select
              id="report-source"
              value={filters.source ?? ""}
              onChange={(event) => {
                setFilters({
                  ...filters,
                  source: event.target.value === "" ? undefined : event.target.value,
                });
              }}
            >
              <option value="">{t("crm.reports.any")}</option>
              {sources.choices.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </Select>
          </>
        ) : null}
      </Inline>
      {owner === undefined ? null : <Text role="alert">{owner}</Text>}
      {range === undefined ? null : <Text role="alert">{range}</Text>}
      {owner === undefined && range === undefined ? <Report kind={kind} filters={filters} /> : null}
    </Stack>
  );
}

/** What a report's call needs from the filters: the narrowing ones, only when set. */
const narrow = (
  filters: Filters,
  use: { readonly pipeline: boolean; readonly source: boolean },
): { ownerId?: string; pipelineId?: string; source?: string } => ({
  ...(filters.ownerId === undefined ? {} : { ownerId: filters.ownerId }),
  ...(use.pipeline && filters.pipelineId !== undefined ? { pipelineId: filters.pipelineId } : {}),
  ...(use.source && filters.source !== undefined ? { source: filters.source } : {}),
});

function Report(props: { readonly kind: ReportKind; readonly filters: Filters }): ReactNode {
  switch (props.kind) {
    case "pipeline":
      return <PipelineReport filters={props.filters} />;
    case "sales":
      return <SalesReport filters={props.filters} />;
    case "conversion":
      return <ConversionReport filters={props.filters} />;
    case "activity":
      return <ActivityReport filters={props.filters} />;
    case "stale":
      return <StaleReport filters={props.filters} />;
    case "funnel":
      return <FunnelReport filters={props.filters} />;
  }
}

function Waiting(props: {
  readonly state: "loading" | "failed" | "done";
  readonly problem?: ComponentProps<typeof ProblemAlert>["problem"] | undefined;
  readonly reload: () => void;
  readonly children: ReactNode;
}): ReactNode {
  const t = useT();
  if (props.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (props.state === "failed" && props.problem !== undefined) {
    return <ProblemAlert problem={props.problem} onRetry={props.reload} />;
  }
  return props.children;
}

function PipelineReport(props: { readonly filters: Filters }): ReactNode {
  const t = useT();
  const client = useClient();
  const amount = useAmount();
  const { filters } = props;
  const read = useResource(
    (signal) =>
      client.get("/api/v1/crm/reports/pipeline", {
        query: { from: filters.from, to: filters.to, ...narrow(filters, takes.pipeline) },
        signal,
      }),
    [client, filters],
  );
  const state = read.result.state;
  return (
    <Waiting
      state={state}
      problem={read.result.state === "failed" ? read.result.problem : undefined}
      reload={read.reload}
    >
      {read.result.state === "done" ? (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>{t("crm.reports.stage")}</TableHeader>
              <TableHeader>{t("crm.reports.deals")}</TableHeader>
              <TableHeader>{t("crm.reports.unvalued")}</TableHeader>
              <TableHeader>{t("crm.reports.value")}</TableHeader>
              <TableHeader>{t("crm.reports.weighted")}</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {read.result.value.items.map((row) => (
              <TableRow key={row.stageId}>
                <TableCell>{row.name}</TableCell>
                <TableCell>{row.count}</TableCell>
                <TableCell>{row.unvalued}</TableCell>
                <TableCell>
                  {row.totals.map((total) => (
                    <div key={total.currency ?? ""}>{amount(total.value, total.currency)}</div>
                  ))}
                </TableCell>
                <TableCell>
                  {row.totals.map((total) => (
                    <div key={total.currency ?? ""}>{amount(total.weighted, total.currency)}</div>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
    </Waiting>
  );
}

const percent = (value: number | null, culture: string): string =>
  value === null
    ? ""
    : new Intl.NumberFormat(culture, { style: "percent", maximumFractionDigits: 1 }).format(value);

const days = (value: number | null): string =>
  value === null ? "" : (Math.round(value * 10) / 10).toString();

function SalesReport(props: { readonly filters: Filters }): ReactNode {
  const t = useT();
  const client = useClient();
  const amount = useAmount();
  const culture = useCulture();
  const { filters } = props;
  const read = useResource(
    (signal) =>
      client.get("/api/v1/crm/reports/sales", {
        query: { from: filters.from, to: filters.to, ...narrow(filters, takes.sales) },
        signal,
      }),
    [client, filters],
  );
  return (
    <Waiting
      state={read.result.state}
      problem={read.result.state === "failed" ? read.result.problem : undefined}
      reload={read.reload}
    >
      {read.result.state === "done" ? (
        <Stack>
          <Inline>
            <Text>
              {t("crm.reports.won")}: {read.result.value.won}
            </Text>
            <Text>
              {t("crm.reports.lost")}: {read.result.value.lost}
            </Text>
            <Text>
              {t("crm.reports.winRate")}: {percent(read.result.value.winRate, culture)}
            </Text>
            <Text>
              {t("crm.reports.open")}: {read.result.value.open}
            </Text>
          </Inline>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{t("crm.field.currency")}</TableHeader>
                <TableHeader>{t("crm.reports.won")}</TableHeader>
                <TableHeader>{t("crm.reports.averageWon")}</TableHeader>
                <TableHeader>{t("crm.reports.averageCycle")}</TableHeader>
                <TableHeader>{t("crm.reports.medianCycle")}</TableHeader>
                <TableHeader>{t("crm.reports.velocity")}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {read.result.value.currencies.map((row) => (
                <TableRow key={row.currency ?? ""}>
                  <TableCell>{row.currency ?? t("crm.reports.noCurrency")}</TableCell>
                  <TableCell>{row.won}</TableCell>
                  <TableCell>{amount(row.averageWonValue, row.currency)}</TableCell>
                  <TableCell>{days(row.averageCycleDays)}</TableCell>
                  <TableCell>{days(row.medianCycleDays)}</TableCell>
                  <TableCell>{amount(row.velocity, row.currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Stack>
      ) : null}
    </Waiting>
  );
}

function ConversionReport(props: { readonly filters: Filters }): ReactNode {
  const t = useT();
  const client = useClient();
  const sources = useOptions("lead-source");
  const { filters } = props;
  const read = useResource(
    (signal) =>
      client.get("/api/v1/crm/reports/conversion-by-source", {
        query: { from: filters.from, to: filters.to, ...narrow(filters, takes.conversion) },
        signal,
      }),
    [client, filters],
  );
  return (
    <Waiting
      state={read.result.state}
      problem={read.result.state === "failed" ? read.result.problem : undefined}
      reload={read.reload}
    >
      {read.result.state === "done" ? (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>{t("crm.field.source")}</TableHeader>
              <TableHeader>{t("crm.reports.leads")}</TableHeader>
              <TableHeader>{t("crm.reports.qualified")}</TableHeader>
              <TableHeader>{t("crm.reports.converted")}</TableHeader>
              <TableHeader>{t("crm.reports.convertedWon")}</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {read.result.value.items.map((row) => (
              <TableRow key={row.source}>
                <TableCell>{sources.name(row.source)}</TableCell>
                <TableCell>{row.leads}</TableCell>
                <TableCell>{row.qualified}</TableCell>
                <TableCell>{row.converted}</TableCell>
                <TableCell>{row.convertedWithWon}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
    </Waiting>
  );
}

function ActivityReport(props: { readonly filters: Filters }): ReactNode {
  const t = useT();
  const client = useClient();
  const { filters } = props;
  const read = useResource(
    (signal) =>
      client.get("/api/v1/crm/reports/activity", {
        query: { from: filters.from, to: filters.to, ...narrow(filters, takes.activity) },
        signal,
      }),
    [client, filters],
  );
  return (
    <Waiting
      state={read.result.state}
      problem={read.result.state === "failed" ? read.result.problem : undefined}
      reload={read.reload}
    >
      {read.result.state === "done" ? (
        <Stack>
          <Heading level={2}>{t("crm.reports.done")}</Heading>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{t("crm.field.owner")}</TableHeader>
                <TableHeader>{t("crm.reports.kind")}</TableHeader>
                <TableHeader>{t("crm.reports.count")}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {read.result.value.done.map((row) => (
                <TableRow key={`${row.ownerId ?? ""}:${row.kind}`}>
                  <TableCell>{row.ownerId ?? t("crm.reports.unassigned")}</TableCell>
                  <TableCell>{t(`crm.activity.kind.${row.kind}`)}</TableCell>
                  <TableCell>{row.done}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Heading level={2}>{t("crm.reports.overdue")}</Heading>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{t("crm.field.owner")}</TableHeader>
                <TableHeader>{t("crm.reports.count")}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {read.result.value.overdueTasks.map((row) => (
                <TableRow key={row.ownerId ?? ""}>
                  <TableCell>{row.ownerId ?? t("crm.reports.unassigned")}</TableCell>
                  <TableCell>{row.count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Stack>
      ) : null}
    </Waiting>
  );
}

function StaleReport(props: { readonly filters: Filters }): ReactNode {
  const t = useT();
  const client = useClient();
  const pipelines = usePipelines();
  const dateTime = useDateTime();
  const { filters } = props;
  const read = useResource(
    (signal) =>
      client.get("/api/v1/crm/reports/stale-deals", {
        query: narrow(filters, takes.stale),
        signal,
      }),
    [client, filters],
  );
  return (
    <Waiting
      state={read.result.state}
      problem={read.result.state === "failed" ? read.result.problem : undefined}
      reload={read.reload}
    >
      {read.result.state === "done" ? (
        <Stack>
          {read.result.value.truncated ? <Text tone="muted">{t("crm.reports.truncated")}</Text> : null}
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{t("crm.field.name")}</TableHeader>
                <TableHeader>{t("crm.field.stage")}</TableHeader>
                <TableHeader>{t("crm.reports.why")}</TableHeader>
                <TableHeader>{t("crm.reports.lastActivity")}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {read.result.value.items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <RecordLink base="/deals" id={row.id}>
                      {row.name}
                    </RecordLink>
                  </TableCell>
                  <TableCell>{pipelines.stageName(row.stageId)}</TableCell>
                  <TableCell>
                    {[
                      row.noNextStep ? t("crm.reports.noNextStep") : "",
                      row.noRecentActivity ? t("crm.reports.noRecentActivity") : "",
                    ]
                      .filter((reason) => reason !== "")
                      .join(", ")}
                  </TableCell>
                  <TableCell>{row.lastActivityAt === null ? "" : dateTime(row.lastActivityAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Stack>
      ) : null}
    </Waiting>
  );
}

function FunnelReport(props: { readonly filters: Filters }): ReactNode {
  const t = useT();
  const client = useClient();
  const stages = useOptions("lifecycle-stage");
  const { filters } = props;
  const read = useResource(
    (signal) =>
      client.get("/api/v1/crm/reports/lifecycle-funnel", {
        query: { from: filters.from, to: filters.to, ...narrow(filters, takes.funnel) },
        signal,
      }),
    [client, filters],
  );
  return (
    <Waiting
      state={read.result.state}
      problem={read.result.state === "failed" ? read.result.problem : undefined}
      reload={read.reload}
    >
      {read.result.state === "done" ? (
        <Stack>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{t("crm.field.lifecycleStage")}</TableHeader>
                <TableHeader>{t("crm.reports.entered")}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {read.result.value.stages.map((row) => (
                <TableRow key={row.stage}>
                  <TableCell>{stages.name(row.stage)}</TableCell>
                  <TableCell>{row.entered}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Heading level={2}>{t("crm.reports.transitions")}</Heading>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{t("crm.reports.from")}</TableHeader>
                <TableHeader>{t("crm.reports.to")}</TableHeader>
                <TableHeader>{t("crm.reports.count")}</TableHeader>
                <TableHeader>{t("crm.reports.medianDays")}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {read.result.value.transitions.map((row) => (
                <TableRow key={`${row.from ?? ""}>${row.to}`}>
                  <TableCell>{row.from === null ? "" : stages.name(row.from)}</TableCell>
                  <TableCell>{stages.name(row.to)}</TableCell>
                  <TableCell>{row.count}</TableCell>
                  <TableCell>{days(row.medianDays)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Stack>
      ) : null}
    </Waiting>
  );
}
