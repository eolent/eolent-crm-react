import { createClientFor } from "@eolent/api-client";
import type { ClientOf, ClientOptions } from "@eolent/api-client";
import type { FilterableProperties } from "./generated/filterable.ts";
import type { SortableProperties } from "./generated/sortable.ts";
import type { components, operations, paths } from "./generated/schema.ts";

/** The client of a backend with the CRM module: typed from `openapi/crm.v1.json`, the golden description of eolent-crm-dotnet at the same version. */
export type CrmClient = ClientOf<paths, FilterableProperties, SortableProperties>;

/** Creates the client of a backend with the CRM module; the options are those of `createClient` of `@eolent/api-client`. */
export function createCrmClient(options: ClientOptions): CrmClient {
  return createClientFor<paths, FilterableProperties, SortableProperties>(options);
}

export type {
  components as CrmComponents,
  FilterableProperties as CrmFilterableProperties,
  SortableProperties as CrmSortableProperties,
  operations as CrmOperations,
  paths as CrmPaths,
};
