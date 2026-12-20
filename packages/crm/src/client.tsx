import { createContext, use } from "react";
import type { ReactNode } from "react";
import type { CrmClient } from "./api.ts";

const ClientContext = createContext<CrmClient | undefined>(undefined);

/** Thrown when a screen of the module is used without its client: a wiring mistake, never "no data". */
export class MissingClientError extends Error {
  constructor() {
    super("The CRM screens need a CrmClientProvider above them.");
    this.name = "MissingClientError";
  }
}

/** Gives the screens of the module the client of the backend (`createCrmClient`). */
export function CrmClientProvider(props: {
  readonly client: CrmClient;
  readonly children?: ReactNode;
}): ReactNode {
  return <ClientContext value={props.client}>{props.children}</ClientContext>;
}

/** The client of the nearest provider. */
export function useClient(): CrmClient {
  const client = use(ClientContext);
  if (client === undefined) {
    throw new MissingClientError();
  }
  return client;
}
