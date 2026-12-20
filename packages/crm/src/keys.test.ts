import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { crmMessages } from "./messages.ts";

// Every text a screen asks for must exist in both languages: a missing key would show as the key itself.
describe("the texts the screens use", () => {
  it("exist in English and Czech", () => {
    const sources = readdirSync(import.meta.dirname).filter(
      (name) => /\.tsx?$/.test(name) && !name.includes(".test.") && name !== "messages.ts",
    );
    const used = new Set<string>();
    for (const name of sources) {
      const text = readFileSync(join(import.meta.dirname, name), "utf8");
      for (const match of text.matchAll(/\bt\(\s*["`](crm\.[A-Za-z.]+)(\$\{)?/g)) {
        if (match[2] === undefined) {
          used.add(match[1] ?? "");
        }
      }
    }
    expect(used.size).toBeGreaterThan(10);
    for (const key of used) {
      expect(crmMessages.en?.[key], `English ${key}`).toBeTruthy();
      expect(crmMessages.cs?.[key], `Czech ${key}`).toBeTruthy();
    }
  });
});
