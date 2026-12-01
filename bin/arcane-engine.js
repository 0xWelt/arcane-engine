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

const vpx = join(root, "node_modules", "vite-plus", "bin", "vpx");
if (existsSync(vpx) && existsSync(source)) {
  run(process.execPath, [vpx, source, ...args]);
}

console.error(
  'Arcane Engine CLI is not ready. Run `vp install`, then `vp run cast -- --question "..."` or `vp run build`.',
);
process.exit(1);
