// Runs every topic file (*.ts) and prints a pass/fail summary.
//
//   node scripts/run-all.mjs             run everything
//   node scripts/run-all.mjs solid       only files whose path contains "solid" (case-insensitive)
//   node scripts/run-all.mjs --verbose   also print each file's output
//
// A file passes when it exits with code 0 (every example file asserts and throws on failure).
// New folders and files are picked up automatically; no list to maintain.
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

// Learning order. Any other folder runs after these, alphabetically.
const FOLDER_ORDER = ["OOPS", "SOLID", "design-patterns", "PROBLEMS"];
const SKIP = new Set(["node_modules", "dist", "scripts"]);

const args = process.argv.slice(2);
const verbose = args.includes("--verbose");
const filter = args.find(a => !a.startsWith("--"))?.toLowerCase();

const rank = dir => {
  const i = FOLDER_ORDER.indexOf(dir);
  return i === -1 ? FOLDER_ORDER.length : i;
};

const folders = readdirSync(root, { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.startsWith(".") && !SKIP.has(d.name))
  .map(d => d.name)
  .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

const files = folders.flatMap(folder =>
  readdirSync(join(root, folder), { recursive: true })
    .map(String)
    .filter(f => f.endsWith(".ts") && !f.endsWith(".d.ts"))
    .sort()
    .map(f => `${folder}/${f.split("\\").join("/")}`)
).filter(f => !filter || f.toLowerCase().includes(filter));

if (files.length === 0) {
  console.error(filter ? `No files match "${filter}".` : "No topic files found.");
  process.exit(1);
}

const tail = (text, n) => text.trimEnd().split("\n").slice(-n).join("\n");
let failed = 0;

for (const file of files) {
  const started = Date.now();
  const result = spawnSync(process.execPath, [file], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, NODE_NO_WARNINGS: "1" }
  });
  const ms = Date.now() - started;
  const ok = result.status === 0;
  console.log(`${ok ? "PASS" : "FAIL"}  ${file} (${ms} ms)`);

  if (verbose && result.stdout) console.log(result.stdout.trimEnd());
  if (!ok) {
    failed++;
    if (result.stdout) console.log(tail(result.stdout, 15));
    if (result.stderr) console.log(tail(result.stderr, 15));
    if (result.error) console.log(String(result.error));
  }
}

console.log(`\n${files.length - failed} passed, ${failed} failed, ${files.length} total`);
process.exit(failed === 0 ? 0 : 1);
