import type { CrmPaths } from "./api.ts";

/**
 * A record the timeline and activities belong to: a lead, person, company or opportunity of this module, or a record of another module named by its `module`, `entityType` and `entityId` (PRD A2; kept as text, no foreign key).
 */
export type RecordRef =
  | { readonly kind: "lead" | "person" | "company" | "opportunity"; readonly id: string }
  | {
      readonly kind: "external";
      readonly module: string;
      readonly entityType: string;
      readonly entityId: string;
    };

/** The `filter[record]` text of a record (`lead:<id>`, `external:<module>:<entityType>:<entityId>`). */
export function recordFilter(record: RecordRef): string {
  return record.kind === "external"
    ? `external:${record.module}:${record.entityType}:${record.entityId}`
    : `${record.kind}:${record.id}`;
}

/** The link an activity created on the record carries. */
export function recordLink(record: RecordRef): {
  readonly kind: string;
  readonly recordId: string | null;
  readonly module: string | null;
  readonly entityType: string | null;
  readonly entityId: string | null;
} {
  return record.kind === "external"
    ? {
        kind: "external",
        recordId: null,
        module: record.module,
        entityType: record.entityType,
        entityId: record.entityId,
      }
    : { kind: record.kind, recordId: record.id, module: null, entityType: null, entityId: null };
}

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;
/** An activity as the API shows it. */
export type ActivityResponse = JsonBody<CrmPaths["/api/v1/crm/activities/{activityId}"]["get"]>;
/** One entry of a timeline. */
export type TimelineItem = JsonBody<CrmPaths["/api/v1/crm/timeline"]["get"]>["items"][number];

/** A guid, as the backend's ids and the owner filter need it. */
export const isGuid = (value: string | undefined): value is string =>
  value !== undefined && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** The moment a `datetime-local` value means, as the API wants it (UTC); null for an empty value. */
export function toInstant(value: string | undefined): string | null {
  const text = (value ?? "").trim();
  return text === "" ? null : new Date(text).toISOString();
}
