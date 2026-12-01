#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const built = join(root, "dist", "cli.js");
const source = join(root, "src", "run-cli.ts");
const args = process.argv.slice(2);

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { stdio: "inherit" });
  process.exit(result.status ?? 1);
}

if (existsSync(built)) {
  run(process.execPath, [built, ...args]);
}

const tsxCandidates = [
  join(root, "node_modules", "tsx", "dist", "cli.mjs"),
  join(root, "node_modules", "tsx", "dist", "cli.js"),
];
const tsx = tsxCandidates.find((path) => existsSync(path));
if (tsx && existsSync(source)) {
  run(process.execPath, [tsx, source, ...args]);
}

console.error(
  'Arcane Engine CLI is not ready. Run `npm install`, then `npm run cast -- --question "..."` or `npm run build`.',
);
process.exit(1);
