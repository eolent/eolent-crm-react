export { createCrmClient } from "./api.ts";
export type {
  CrmClient,
  CrmComponents,
  CrmFilterableProperties,
  CrmSortableProperties,
  CrmOperations,
  CrmPaths,
} from "./api.ts";
export { MissingClientError, CrmClientProvider, useClient } from "./client.tsx";
export { crmMessages } from "./messages.ts";
export { crmModule } from "./module.ts";
export { LeadsPage } from "./leads.tsx";
export type { LeadResponse } from "./types.ts";
export { MyTasksPage, ActivityDialog, ActivityView, activityKinds } from "./activities.tsx";
export { CrmTimeline } from "./timeline.tsx";
export type { ActivityResponse, RecordRef, TimelineItem } from "./record.ts";
export { EmailComposer, EmailView, MailReviewPage, SendEmailButton } from "./email.tsx";
export type { EmailMessageResponse, Recipient } from "./email.tsx";
