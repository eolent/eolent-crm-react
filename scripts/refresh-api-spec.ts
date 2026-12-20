// Takes a newer OpenAPI description of the module for @eolent/crm: from a file (the golden file of eolent-crm-dotnet, openapi/crm.v1.json, at the release of the same
// version) or from the URL of a running backend that has the CRM module (/openapi/v1.json).
//   node scripts/refresh-api-spec.ts <path or URL>
import { readFileSync, writeFileSync } from "node:fs";

const source = process.argv[2];
if (!source) {
  console.error("Usage: node scripts/refresh-api-spec.ts <path or URL of an OpenAPI 3.1 description>");
  process.exit(2);
}

const text = /^https?:\/\//.test(source) ? await (await fetch(source)).text() : readFileSync(source, "utf8");
const description = JSON.parse(text) as { openapi?: string };
if (!description.openapi?.startsWith("3.1")) {
  console.error("That is not an OpenAPI 3.1 description.");
  process.exit(1);
}

// Written as it came (after the check that it is OpenAPI 3.1), so the copy equals the golden file byte for byte.
writeFileSync(new URL("../packages/crm/openapi/crm.v1.json", import.meta.url), text);
console.log("packages/crm/openapi/crm.v1.json written. Run: pnpm api:generate");
