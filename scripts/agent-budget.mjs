// Decides whether the agent may run once more on a pull request.
// The counter is the Actions history of opencode.yml: the agent's tokens have no right to change it.
// Every admitted request is a run named "agent PR #<number>" (run-name in opencode.yml); re-runs,
// timeouts and cancelled runs count as well.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Attempts spent on the pull request, including the current one. */
export function countAttempts(runs, current) {
  const title = `agent PR #${current.number}`;
  let used = current.attempt;
  for (const run of runs) {
    if (run.id === current.id || run.display_title !== title) continue;
    // Requests that came later must not take the place of the current one.
    // A re-run is always the latest request, so it counts all of them.
    if (current.attempt === 1 && run.run_number > current.runNumber) continue;
    used += run.run_attempt;
  }
  return used;
}

function readRuns(repository, since) {
  const output = execFileSync(
    "gh",
    [
      "api",
      "--paginate",
      `repos/${repository}/actions/workflows/opencode.yml/runs?per_page=100&created=${encodeURIComponent(`>=${since}`)}`,
      "--jq",
      ".workflow_runs[] | {id, run_number, run_attempt, display_title}",
    ],
    { encoding: "utf8" },
  );
  return output
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
}

function positiveInteger(name) {
  const value = Number(process.env[name]);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return value;
}

function main() {
  const { GITHUB_OUTPUT, GITHUB_REPOSITORY, PR_CREATED_AT } = process.env;
  if (!GITHUB_OUTPUT || !GITHUB_REPOSITORY || !PR_CREATED_AT) {
    throw new Error("GITHUB_OUTPUT, GITHUB_REPOSITORY and PR_CREATED_AT are required.");
  }
  const limit = positiveInteger("AGENT_PR_LIMIT");
  const used = countAttempts(readRuns(GITHUB_REPOSITORY, PR_CREATED_AT), {
    id: positiveInteger("GITHUB_RUN_ID"),
    runNumber: positiveInteger("GITHUB_RUN_NUMBER"),
    attempt: positiveInteger("GITHUB_RUN_ATTEMPT"),
    number: positiveInteger("NUMBER"),
  });
  const decision = used <= limit ? "allowed" : "limit_exhausted";
  console.log(`Attempt ${used}, limit ${limit}: ${decision}.`);
  appendFileSync(GITHUB_OUTPUT, `used=${used}\ndecision=${decision}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
