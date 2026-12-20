import { useCulture } from "@eolent/shell";
import { useResource } from "@eolent/shell/data";
import { useClient } from "./client.tsx";
import type { OptionValue } from "./types.ts";

/** The kinds of option list of the backend (PRD OL1). */
export type OptionKind =
  "lifecycle-stage" | "lead-source" | "disqualify-reason" | "lost-reason" | "signal-kind";

/** The name of a value in the culture of the person, then in English, then its code. */
export function optionName(option: Pick<OptionValue, "code" | "names">, culture: string): string {
  const names = option.names as Readonly<Record<string, string | undefined>>;
  return names[culture] ?? names[culture.split("-")[0] ?? ""] ?? names.en ?? option.code;
}

/** The active values of one option list, read once, with a function that names a code (a code that is not in the list names itself). */
export function useOptions(kind: OptionKind): {
  readonly loaded: boolean;
  readonly items: readonly OptionValue[];
  readonly name: (code: string) => string;
  readonly choices: readonly { readonly value: string; readonly label: string }[];
} {
  const client = useClient();
  const culture = useCulture();
  const options = useResource(
    (signal) => client.get("/api/v1/crm/options/{kind}", { path: { kind }, signal }),
    [client, kind],
  );
  const items = options.result.state === "done" ? options.result.value.items : [];
  const name = (code: string): string => {
    const found = items.find((item) => item.code === code);
    return found === undefined ? code : optionName(found, culture);
  };
  return {
    loaded: options.result.state === "done",
    items,
    name,
    choices: items.map((item) => ({ value: item.code, label: optionName(item, culture) })),
  };
}
