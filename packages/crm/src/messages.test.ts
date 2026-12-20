import { describe, expect, it } from "vitest";
import { crmMessages } from "./messages.ts";

describe("crmMessages", () => {
  it("has the same keys in English and Czech, all under crm.", () => {
    const en = Object.keys(crmMessages.en ?? {}).sort();
    const cs = Object.keys(crmMessages.cs ?? {}).sort();
    expect(en.length).toBeGreaterThan(0);
    expect(cs).toEqual(en);
    expect(en.every((key) => key.startsWith("crm."))).toBe(true);
  });
});
