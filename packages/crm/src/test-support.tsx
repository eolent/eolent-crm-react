import { ApiError } from "@eolent/api-client";
import { createAccess, createStaticAuthSession } from "@eolent/core";
import { AccessProvider, AuthProvider } from "@eolent/core/react";
import { I18nProvider, ToastProvider, createTranslator, shellMessages } from "@eolent/shell";
import { beforeAll } from "vitest";
import type { ReactNode } from "react";
import type { CrmClient } from "./api.ts";
import { CrmClientProvider, crmMessages } from "./index.ts";

/** jsdom has no `showModal` and `close` on a dialog: the stubs set the `open` attribute like a browser and fire the close event. */
export function stubDialogs(): void {
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype as unknown as { showModal: () => void; close: () => void };
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  });
}

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly options: Record<string, unknown> | undefined;
}

/** The error the backend's problem details become: `status`, the `code` of the module and its title. */
export const problem = (status: number, code: string, title = "Refused"): ApiError =>
  new ApiError({ type: `urn:eolent:error:${code}`, title, status, code, traceId: "trace-1" });

/** A client that answers from a table of `METHOD path` to a function, and records every call. */
export function fakeClient(
  answers: Record<string, (options: Record<string, unknown> | undefined) => unknown>,
): {
  client: CrmClient;
  calls: Call[];
} {
  const calls: Call[] = [];
  const on =
    (method: string) =>
    (path: string, options?: Record<string, unknown>): Promise<unknown> => {
      calls.push({ method, path, options });
      const answer = answers[`${method} ${path}`];
      if (answer === undefined) {
        return Promise.reject(new Error(`unexpected ${method} ${path}`));
      }
      try {
        return Promise.resolve(answer(options));
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error("failed"));
      }
    };
  return {
    client: {
      get: on("GET"),
      post: on("POST"),
      put: on("PUT"),
      patch: on("PATCH"),
      delete: on("DELETE"),
    } as unknown as CrmClient,
    calls,
  };
}

/** The shell's providers around a screen: texts in the given culture, the given permissions, toasts and the client. */
export function Wrapper(props: {
  readonly client: CrmClient;
  readonly permissions?: readonly string[];
  readonly culture?: string;
  /** The id of the signed-in person (default: one that is not a guid, as a person of an identity provider with another id). */
  readonly subject?: string;
  readonly children: ReactNode;
}): ReactNode {
  const culture = props.culture ?? "en";
  const translator = createTranslator({
    culture,
    messages: crmMessages[culture] ?? {},
    fallback: shellMessages,
  });
  return (
    <I18nProvider translator={translator}>
      <AccessProvider
        access={createAccess({ tenantId: "t", permissions: props.permissions ?? [], features: {} })}
      >
        <ToastProvider>
          <AuthProvider session={createStaticAuthSession("t", { subject: props.subject ?? "someone" })}>
            <CrmClientProvider client={props.client}>{props.children}</CrmClientProvider>
          </AuthProvider>
        </ToastProvider>
      </AccessProvider>
    </I18nProvider>
  );
}
