import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { crmLanguages, crmMessages } from "../packages/crm/src/messages.ts";

// The languages of the languages plan (eolent/eolent docs/languages.md): every language of the list other than English and Czech has a file with exactly the keys of English,
// the named arguments of each message, and the plural forms the language needs (Polish `one`, `few`, `many`, `other`; Japanese `other`); a message is valid ICU.
const languages = ["de", "es", "fr", "it", "pt-BR", "pl", "nl", "sk", "ja", "zh-Hans"] as const;

type Messages = Readonly<Record<string, string>>;
const english: Messages = crmMessages.en ?? {};

// The ICU parser the shell uses, found from the shell package so the repository needs no dependency of its own.
const fromShell = createRequire(
  createRequire(join(import.meta.dirname, "..", "packages", "crm", "package.json")).resolve("@eolent/shell"),
);
const { IntlMessageFormat } = (await import(pathToFileURL(fromShell.resolve("intl-messageformat")).href)) as {
  IntlMessageFormat: new (text: string, culture: string) => { getAst(): readonly Ast[] };
};

interface Ast {
  readonly type: number;
  readonly value?: string;
  readonly options?: Readonly<Record<string, { readonly value: readonly Ast[] }>>;
  readonly children?: readonly Ast[];
}
// The element types of the ICU parser: 1 argument, 2 number, 3 date, 4 time, 5 select, 6 plural, 8 tag.
const argumentTypes = new Set([1, 2, 3, 4, 5, 6]);

/** The named arguments of a message, and for each plural or select the categories it has, as sorted lists. */
function shapeOf(text: string, culture: string): { args: string[]; forms: string[] } {
  const args = new Set<string>();
  const forms: string[] = [];
  const walk = (nodes: readonly Ast[]): void => {
    for (const node of nodes) {
      if (argumentTypes.has(node.type) && node.value !== undefined) {
        args.add(node.value);
      }
      if ((node.type === 5 || node.type === 6) && node.options !== undefined) {
        forms.push(
          `${node.type === 6 ? "plural" : "select"}:${node.value ?? ""}:${Object.keys(node.options).sort().join(",")}`,
        );
        for (const option of Object.values(node.options)) {
          walk(option.value);
        }
      }
      if (node.children !== undefined) {
        walk(node.children);
      }
    }
  };
  walk(new IntlMessageFormat(text, culture).getAst());
  return { args: [...args].sort(), forms: forms.sort() };
}

/** Whether a text is valid ICU: some English texts are examples of a number pattern ({counter:0000}) and are plain text for the shell. */
function englishParses(text: string): boolean {
  try {
    new IntlMessageFormat(text, "en");
    return true;
  } catch {
    return false;
  }
}

/** The brace groups of a text, as written. */
function bracesOf(text: string): string[] {
  return text.match(/\{[^}]*\}/g) ?? [];
}

/** The plural categories a language needs: those its rules give the integers 0 to 1000, and `other`. */
function requiredPlurals(culture: string): string[] {
  const rules = new Intl.PluralRules(culture);
  const found = new Set<string>(["other"]);
  for (let n = 0; n <= 1000; n++) {
    found.add(rules.select(n));
  }
  return [...found].sort();
}

const exactCategories = /^(=\d+)$/;

describe.each(languages)("the crm screens in %s", (culture) => {
  const file = join(import.meta.dirname, "..", "packages", "crm", "src", `messages.${culture}.ts`);
  it("has its file", () => {
    expect(existsSync(file), `${file} is missing`).toBe(true);
  });
  it("has exactly the keys of English, the same named arguments and the plural forms the language needs", async () => {
    const loaded = (await import(file)) as { default: Messages };
    const messages = loaded.default;
    expect(Object.keys(messages).sort()).toEqual(Object.keys(english).sort());
    const needed = requiredPlurals(culture);
    for (const [key, text] of Object.entries(english)) {
      const own = messages[key] ?? "";
      expect(own.trim(), `${key} is empty`).not.toBe("");
      if (!englishParses(text)) {
        // An English text that is an example of a number pattern ({counter:0000}) is plain text for the shell: its translation keeps every brace group as it is, and, like every text, no ASCII apostrophe.
        expect(bracesOf(own), `${key}: brace groups`).toEqual(bracesOf(text));
        expect(own, `${key}: apostrophe`).not.toContain("'");
        continue;
      }
      const base = shapeOf(text, "en");
      const translated = shapeOf(own, culture);
      expect(translated.args, `${key}: named arguments`).toEqual(base.args);
      const plurals = translated.forms.filter((f) => f.startsWith("plural:"));
      expect(plurals.length, `${key}: plural count`).toBe(
        base.forms.filter((f) => f.startsWith("plural:")).length,
      );
      for (const form of plurals) {
        const categories = (form.split(":")[2] ?? "").split(",").filter((c) => !exactCategories.test(c));
        for (const category of needed) {
          expect(categories, `${key}: plural needs "${category}" for ${culture}`).toContain(category);
        }
      }
      expect(
        translated.forms.filter((f) => f.startsWith("select:")),
        `${key}: select forms`,
      ).toEqual(base.forms.filter((f) => f.startsWith("select:")));
    }
  });
});

describe("the exported languages of the crm screens", () => {
  it("are the ten languages, each loader giving the file of its language with the keys of English", async () => {
    expect(Object.keys(crmLanguages).sort()).toEqual([...languages].sort());
    for (const culture of languages) {
      const loader = crmLanguages[culture];
      expect(typeof loader, `${culture} must be a lazy loader`).toBe("function");
      const loaded = (await (loader as () => Promise<{ default: Messages }>)()).default;
      expect(Object.keys(loaded).sort(), `${culture}: keys of the loaded file`).toEqual(
        Object.keys(english).sort(),
      );
      const own = (await import(
        join(import.meta.dirname, "..", "packages", "crm", "src", `messages.${culture}.ts`)
      )) as { default: Messages };
      expect(loaded, `${culture}: the loader loads messages.${culture}.ts`).toBe(own.default);
    }
  });

  it("need the plural categories of their language (Polish: one, few, many, other)", () => {
    expect(requiredPlurals("pl")).toEqual(["few", "many", "one", "other"]);
    expect(requiredPlurals("ja")).toEqual(["other"]);
    expect(requiredPlurals("de")).toEqual(["one", "other"]);
  });
});
