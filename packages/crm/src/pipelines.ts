import { useMemo } from "react";
import { useResource } from "@eolent/shell/data";
import { useClient } from "./client.tsx";
import type { CrmPaths } from "./api.ts";

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;
/** A pipeline with its stages, as the API shows it. */
export type PipelineResponse = JsonBody<CrmPaths["/api/v1/crm/pipelines"]["get"]>["items"][number];
/** One stage of a pipeline. */
export type StageResponse = PipelineResponse["stages"][number];

/** The pipelines of the tenant, read once, with lookups by stage id. A stage that is not found (a deactivated pipeline) names itself by its id. */
export function usePipelines(): {
  readonly loaded: boolean;
  readonly pipelines: readonly PipelineResponse[];
  readonly stage: (id: string) => StageResponse | undefined;
  readonly stageName: (id: string) => string;
  readonly pipelineName: (id: string) => string;
  readonly reload: () => void;
} {
  const client = useClient();
  const read = useResource((signal) => client.get("/api/v1/crm/pipelines", { signal }), [client]);
  const pipelines = useMemo(
    () => (read.result.state === "done" ? read.result.value.items : []),
    [read.result],
  );
  return {
    loaded: read.result.state === "done",
    pipelines,
    stage: (id) => pipelines.flatMap((pipeline) => pipeline.stages).find((stage) => stage.id === id),
    stageName: (id) =>
      pipelines.flatMap((pipeline) => pipeline.stages).find((stage) => stage.id === id)?.name ?? id,
    pipelineName: (id) => pipelines.find((pipeline) => pipeline.id === id)?.name ?? id,
    reload: read.reload,
  };
}
