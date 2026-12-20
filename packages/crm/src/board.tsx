import { useEffect } from "react";
import type { ReactNode } from "react";
import { ProblemAlert, RecordLink, useDate, useSearchState, useT } from "@eolent/shell";
import { useList } from "@eolent/shell/data";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Columns,
  Heading,
  Select,
  Spinner,
  Stack,
  Text,
} from "@eolent/ui";
import { useClient } from "./client.tsx";
import { StageMove, useAmount } from "./opportunities.tsx";
import type { OpportunityResponse } from "./opportunities.tsx";
import { usePipelines } from "./pipelines.ts";

/** The most deals the board reads: a pipeline with more open deals than this shows the newest ones and says so. */
const boardLimit = 300;

/**
 * The pipeline board: one column per open stage of the chosen pipeline, with the open deals in it, their count and their value per currency. A deal moves with the button on its card (a stage menu in a dialog, asking for the lost reason when the
 * stage is a lost one), never by dragging only, so the board works with a keyboard and a screen reader. The pipeline is in the address (`?pipeline=<id>`).
 */
export function PipelineBoardPage(): ReactNode {
  const t = useT();
  const pipelines = usePipelines();
  const [{ pipeline: chosen }, setSearch] = useSearchState({ pipeline: "" });
  const active = pipelines.pipelines.filter((pipeline) => pipeline.active);
  const pipeline = active.find((candidate) => candidate.id === chosen) ?? active[0];
  return (
    <Stack>
      <Heading level={1}>{t("crm.board.title")}</Heading>
      {!pipelines.loaded ? (
        <Spinner label={t("crm.loading")} />
      ) : pipeline === undefined ? (
        <Text tone="muted">{t("crm.board.noPipeline")}</Text>
      ) : (
        <>
          {active.length > 1 ? (
            <Select
              aria-label={t("crm.field.pipeline")}
              value={pipeline.id}
              onChange={(event) => {
                setSearch({ pipeline: event.target.value });
              }}
            >
              {active.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </Select>
          ) : null}
          <Board key={pipeline.id} pipelineId={pipeline.id} />
        </>
      )}
    </Stack>
  );
}

function Board(props: { readonly pipelineId: string }): ReactNode {
  const t = useT();
  const client = useClient();
  const date = useDate();
  const amount = useAmount();
  const pipelines = usePipelines();
  const list = useList(
    (cursor, signal) =>
      client.get("/api/v1/crm/opportunities", {
        query: { limit: 100, ...(cursor === undefined ? {} : { cursor }) },
        filter: { pipeline: props.pipelineId, state: "open" },
        signal,
      }),
    [client, props.pipelineId],
  );
  const { hasMore, loading, more } = list;
  // The board reads page after page until it has every open deal, or the limit.
  useEffect(() => {
    if (hasMore && !loading && list.items.length < boardLimit) {
      more();
    }
  }, [hasMore, loading, more, list.items.length]);
  const pipeline = pipelines.pipelines.find((candidate) => candidate.id === props.pipelineId);
  const stages = (pipeline?.stages ?? [])
    .filter((stage) => stage.kind === "open")
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (list.problem !== undefined) {
    return <ProblemAlert problem={list.problem} onRetry={list.reload} />;
  }
  return (
    <Stack>
      {hasMore && list.items.length >= boardLimit ? (
        <Text tone="muted">{t("crm.board.limited", { count: boardLimit })}</Text>
      ) : null}
      {loading && list.items.length === 0 ? <Spinner label={t("crm.loading")} /> : null}
      <Columns>
        {stages.map((stage) => {
          const deals = list.items.filter((deal) => deal.stageId === stage.id);
          return (
            <Card key={stage.id} role="region" aria-label={stage.name}>
              <CardHeader>
                <CardTitle as="h2">
                  {stage.name} <Badge>{deals.length}</Badge>
                </CardTitle>
                <Text tone="muted">{totals(deals, amount)}</Text>
              </CardHeader>
              <CardContent>
                <Stack>
                  {deals.length === 0 ? <Text tone="muted">{t("crm.board.empty")}</Text> : null}
                  {deals.map((deal) => (
                    <DealCard
                      key={deal.id}
                      deal={deal}
                      amount={amount(deal.value, deal.currency)}
                      close={deal.expectedClose === null ? "" : date(deal.expectedClose)}
                      onMoved={list.reload}
                    />
                  ))}
                </Stack>
              </CardContent>
            </Card>
          );
        })}
      </Columns>
    </Stack>
  );
}

function DealCard(props: {
  readonly deal: OpportunityResponse;
  readonly amount: string;
  readonly close: string;
  readonly onMoved: () => void;
}): ReactNode {
  const t = useT();
  const { deal } = props;
  return (
    <Card>
      <CardContent>
        <Stack>
          <RecordLink base="/deals" id={deal.id} variant="ghost" size="sm">
            {deal.name}
          </RecordLink>
          <Text>{props.amount}</Text>
          {props.close === "" ? null : (
            <Text tone="muted">{t("crm.board.closes", { date: props.close })}</Text>
          )}
          {deal.flagged === true ? <Badge>{t("crm.deal.noNextStep")}</Badge> : null}
          <StageMove deal={deal} onChanged={props.onMoved} />
        </Stack>
      </CardContent>
    </Card>
  );
}

/** The value of the deals of a column per currency, as text (deals without a value are not counted; currencies are never added together, PRD O6). */
function totals(
  deals: readonly OpportunityResponse[],
  amount: (value: number | null, currency: string | null) => string,
): string {
  const sums = new Map<string, number>();
  for (const deal of deals) {
    if (deal.value !== null) {
      sums.set(deal.currency ?? "", (sums.get(deal.currency ?? "") ?? 0) + deal.value);
    }
  }
  return [...sums.entries()]
    .map(([currency, sum]) => amount(sum, currency === "" ? null : currency))
    .join(" · ");
}
