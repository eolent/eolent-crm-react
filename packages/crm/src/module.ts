import type { ComponentType } from "react";
import type { ModuleRegistration } from "@eolent/core";
import { MyTasksPage } from "./activities.tsx";
import { MailReviewPage } from "./email.tsx";
import { PipelineBoardPage } from "./board.tsx";
import { OpportunitiesPage } from "./opportunities.tsx";
import { ConsentPage, EmailTemplatesPage, MailboxesPage, RulesPage } from "./mail-settings.tsx";
import { ReportsPage } from "./reports.tsx";
import { OptionsPage } from "./option-settings.tsx";
import { PipelinesPage } from "./pipeline-settings.tsx";
import { LeadsPage } from "./leads.tsx";

/**
 * The frontend module of the CRM: a route and a menu entry per screen, with the permissions of the backend manifest (`Crm.*`). Register it with `registry.register(crmModule())`, give the shell a
 * `CrmClientProvider`, and register `crmMessages` in the message catalog. It grows with the slices of the plan (docs/plans/r3-screens.md).
 */
export function crmModule(): ModuleRegistration<ComponentType> {
  return {
    name: "Crm",
    routes: [
      { id: "crm.leads", path: "/leads", component: LeadsPage, permission: "Crm.Leads.Read" },
      { id: "crm.lead", path: "/leads/:id", component: LeadsPage, permission: "Crm.Leads.Read" },
      { id: "crm.tasks", path: "/tasks", component: MyTasksPage, permission: "Crm.Activities.Read" },
      {
        id: "crm.review",
        path: "/mail-review",
        component: MailReviewPage,
        permission: "Crm.Activities.Create",
      },
      {
        id: "crm.review.item",
        path: "/mail-review/:id",
        component: MailReviewPage,
        permission: "Crm.Activities.Create",
      },
      { id: "crm.deals", path: "/deals", component: OpportunitiesPage, permission: "Crm.Opportunities.Read" },
      {
        id: "crm.deal",
        path: "/deals/:id",
        component: OpportunitiesPage,
        permission: "Crm.Opportunities.Read",
      },
      { id: "crm.board", path: "/board", component: PipelineBoardPage, permission: "Crm.Opportunities.Read" },
      {
        id: "crm.pipelines",
        path: "/pipelines",
        component: PipelinesPage,
        permission: "Crm.Opportunities.Read",
      },
      {
        id: "crm.pipeline",
        path: "/pipelines/:id",
        component: PipelinesPage,
        permission: "Crm.Opportunities.Read",
      },
      { id: "crm.options", path: "/options", component: OptionsPage, permission: "Crm.Options.Manage" },
      {
        id: "crm.templates",
        path: "/email-templates",
        component: EmailTemplatesPage,
        permission: "Crm.Email.Send",
      },
      {
        id: "crm.mailboxes",
        path: "/mailboxes",
        component: MailboxesPage,
        permission: "Crm.Mailboxes.Manage",
      },
      { id: "crm.rules", path: "/rules", component: RulesPage, permission: "Crm.Rules.Manage" },
      { id: "crm.consent", path: "/consent", component: ConsentPage, permission: "Crm.Consent.Read" },
      { id: "crm.reports", path: "/reports", component: ReportsPage, permission: "Crm.Reports.Read" },
    ],
    menu: [
      {
        id: "crm.menu.leads",
        label: "crm.menu.leads",
        route: "crm.leads",
        order: 10,
        group: "sales",
        permission: "Crm.Leads.Read",
      },
      {
        id: "crm.menu.tasks",
        label: "crm.menu.tasks",
        route: "crm.tasks",
        order: 11,
        group: "sales",
        permission: "Crm.Activities.Read",
      },
      {
        id: "crm.menu.review",
        label: "crm.menu.review",
        route: "crm.review",
        order: 12,
        group: "sales",
        permission: "Crm.Activities.Create",
      },
      {
        id: "crm.menu.deals",
        label: "crm.menu.deals",
        route: "crm.deals",
        order: 20,
        group: "sales",
        permission: "Crm.Opportunities.Read",
      },
      {
        id: "crm.menu.board",
        label: "crm.menu.board",
        route: "crm.board",
        order: 21,
        group: "sales",
        permission: "Crm.Opportunities.Read",
      },
      {
        id: "crm.menu.pipelines",
        label: "crm.menu.pipelines",
        route: "crm.pipelines",
        order: 90,
        group: "settings",
        permission: "Crm.Opportunities.Read",
      },
      {
        id: "crm.menu.options",
        label: "crm.menu.options",
        route: "crm.options",
        order: 91,
        group: "settings",
        permission: "Crm.Options.Manage",
      },
      {
        id: "crm.menu.templates",
        label: "crm.menu.templates",
        route: "crm.templates",
        order: 92,
        group: "settings",
        permission: "Crm.Email.Send",
      },
      {
        id: "crm.menu.mailboxes",
        label: "crm.menu.mailboxes",
        route: "crm.mailboxes",
        order: 93,
        group: "settings",
        permission: "Crm.Mailboxes.Manage",
      },
      {
        id: "crm.menu.rules",
        label: "crm.menu.rules",
        route: "crm.rules",
        order: 94,
        group: "settings",
        permission: "Crm.Rules.Manage",
      },
      {
        id: "crm.menu.consent",
        label: "crm.menu.consent",
        route: "crm.consent",
        order: 95,
        group: "settings",
        permission: "Crm.Consent.Read",
      },
      {
        id: "crm.menu.reports",
        label: "crm.menu.reports",
        route: "crm.reports",
        order: 30,
        group: "sales",
        permission: "Crm.Reports.Read",
      },
    ],
    create: [
      {
        id: "crm.create.lead",
        label: "crm.leads.new",
        route: "crm.leads",
        permission: "Crm.Leads.Create",
      },
      {
        id: "crm.create.deal",
        label: "crm.deals.new",
        route: "crm.deals",
        permission: "Crm.Opportunities.Create",
      },
    ],
  };
}
