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
export { crmLanguages, crmMessages } from "./messages.ts";
export { crmModule } from "./module.ts";
export { LeadsPage } from "./leads.tsx";
export type { LeadResponse } from "./types.ts";
export { MyTasksPage, ActivityDialog, ActivityView, activityKinds } from "./activities.tsx";
export { CrmTimeline } from "./timeline.tsx";
export type { ActivityResponse, RecordRef, TimelineItem } from "./record.ts";
export { EmailComposer, EmailView, MailReviewPage, SendEmailButton } from "./email.tsx";
export type { EmailMessageResponse, Recipient } from "./email.tsx";
export { OpportunitiesPage, StageMove, useAmount } from "./opportunities.tsx";
export type { OpportunityResponse } from "./opportunities.tsx";
export { PipelineBoardPage } from "./board.tsx";
export { usePipelines } from "./pipelines.ts";
export type { PipelineResponse, StageResponse } from "./pipelines.ts";
export { CrmProfileSection } from "./profile.tsx";
export type { PartyKind, ProfileResponse } from "./profile.tsx";
export { PipelinesPage } from "./pipeline-settings.tsx";
export { OptionsPage, optionKinds } from "./option-settings.tsx";
export { ConsentPage, EmailTemplatesPage, MailboxesPage, RulesPage, ruleKinds } from "./mail-settings.tsx";
export { AdminPage, AdminForm } from "./admin-page.tsx";
export type { AdminColumn, AdminFormProps } from "./admin-page.tsx";
export { ReportsPage, reportKinds } from "./reports.tsx";
export type { ReportKind } from "./reports.tsx";
