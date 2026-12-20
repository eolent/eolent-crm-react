// Points the workspace at kit packages packed from another checkout of eolent-react (its `pnpm check:packages` writes them to `artifacts/`), for the nightly check against the kit's main branch.
// It writes `overrides` to pnpm-workspace.yaml; run `pnpm install --no-frozen-lockfile` after it. CI only: the change is never committed.
// Usage: node scripts/use-kit-tarballs.ts <folder with the kit's tarballs>
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

if (/^overrides:/m.test(readFileSync("pnpm-workspace.yaml", "utf8"))) {
  throw new Error("pnpm-workspace.yaml already has overrides: run this once, on a clean checkout.");
}
const kitPackages = ["api-client", "core", "shell", "ui"];
if (process.argv[2] === undefined) {
  throw new Error("Give the folder with the kit's tarballs.");
}
const folder = resolve(process.argv[2]);
const tarballs = readdirSync(folder);
const lines = kitPackages.map((name) => {
  const tarball = tarballs.find((file) => new RegExp(`^eolent-${name}-\\d.*\\.tgz$`).test(file));
  if (tarball === undefined) {
    throw new Error(`No tarball of @eolent/${name} in ${folder}.`);
  }
  return `  "@eolent/${name}": ${JSON.stringify(`file:${join(folder, tarball)}`)}`;
});
appendFileSync("pnpm-workspace.yaml", `overrides:\n${lines.join("\n")}\n`);
console.log(`The kit packages come from ${folder}:\n${lines.join("\n")}`);
