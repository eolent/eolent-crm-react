import type { ComponentType } from "react";
import type { ModuleRegistration } from "@eolent/core";
import { MyTasksPage } from "./activities.tsx";
import { MailReviewPage } from "./email.tsx";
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
    ],
    create: [
      {
        id: "crm.create.lead",
        label: "crm.leads.new",
        route: "crm.leads",
        permission: "Crm.Leads.Create",
      },
    ],
  };
}
