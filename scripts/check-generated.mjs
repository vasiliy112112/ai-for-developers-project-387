// Regenerates contract artifacts and fails if anything differs from the working tree:
// changed, removed or new files in the generated paths. Works without relying on git state.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const generatedPaths = [
  "packages/contract/generated",
  "apps/web/src/api/generated",
  "apps/api/src/generated",
];

function snapshot() {
  const files = new Map();
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else
        files.set(
          relative(".", path),
          createHash("sha256").update(readFileSync(path)).digest("hex"),
        );
    }
  };
  generatedPaths.forEach(walk);
  return files;
}

const before = snapshot();
execSync("npm run generate", { stdio: "inherit" });
const after = snapshot();

const problems = [];
for (const [path, hash] of after) {
  if (!before.has(path)) problems.push(`new file: ${path}`);
  else if (before.get(path) !== hash) problems.push(`changed: ${path}`);
}
for (const path of before.keys()) {
  if (!after.has(path)) problems.push(`removed: ${path}`);
}

if (problems.length > 0) {
  console.error("Generated artifacts were out of date (now regenerated):");
  for (const line of problems) console.error(`  ${line}`);
  console.error(
    "Run `npm run generate` and include the result. Never edit generated files by hand.",
  );
  process.exit(1);
}
console.log(`Generated artifacts are up to date (${after.size} files).`);
