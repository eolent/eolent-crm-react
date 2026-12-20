/** The texts of the CRM screens, by culture; every key starts with `crm.` (register them with `createMessageCatalog().register("crm", crmMessages)`). */
export const crmMessages: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  en: {
    "crm.menu.leads": "Leads",
    "crm.menu.opportunities": "Deals",
    "crm.menu.tasks": "My tasks",
    "crm.menu.reports": "Reports",
    "crm.menu.settings": "CRM settings",
    "crm.close": "Close",
    "crm.cancel": "Cancel",
    "crm.create": "Create",
    "crm.save": "Save",
    "crm.more": "Load more",
    "crm.none": "Nothing here yet.",
  },
  cs: {
    "crm.menu.leads": "Leady",
    "crm.menu.opportunities": "Obchody",
    "crm.menu.tasks": "Moje úkoly",
    "crm.menu.reports": "Přehledy",
    "crm.menu.settings": "Nastavení CRM",
    "crm.close": "Zavřít",
    "crm.cancel": "Zrušit",
    "crm.create": "Vytvořit",
    "crm.save": "Uložit",
    "crm.more": "Načíst další",
    "crm.none": "Zatím tu nic není.",
  },
};
