import type { CrmPaths } from "./api.ts";

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;

/** A lead as the API shows it. */
export type LeadResponse = JsonBody<CrmPaths["/api/v1/crm/leads/{leadId}"]["get"]>;
/** The status changes of a lead, oldest first. */
export type LeadHistoryResponse = JsonBody<CrmPaths["/api/v1/crm/leads/{leadId}/history"]["get"]>;
/** The score of a lead and the entries that make it up. */
export type LeadScoreResponse = JsonBody<CrmPaths["/api/v1/crm/leads/{leadId}/score"]["get"]>;
/** The values of one option list. */
export type OptionsResponse = JsonBody<CrmPaths["/api/v1/crm/options/{kind}"]["get"]>;
/** One value of an option list. */
export type OptionValue = OptionsResponse["items"][number];

/** The statuses of a lead (PRD L2): a user moves a lead freely between the first four. */
export const leadStatuses = ["new", "working", "nurture", "qualified", "disqualified"] as const;
/** The two final statuses, set only by conversion and merge. */
export const finalLeadStatuses = ["converted", "merged"] as const;

/** True for a lead that no longer changes (PRD L2). */
export const isFinal = (lead: { readonly status: string }): boolean =>
  (finalLeadStatuses as readonly string[]).includes(lead.status);
