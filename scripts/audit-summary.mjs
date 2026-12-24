// Turns raw Lighthouse reports into a short list of findings for the audit agent.
// A finding is a failed pass/fail check; its key does not change between runs, so the same problem
// is recognised in existing issues. Speed is reported for context only: it varies on shared runners.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const metricIds = ["first-contentful-paint", "largest-contentful-paint", "total-blocking-time"];
const maxItems = 5;

function describeItem(item) {
  const node = item.node ?? {};
  const text = {
    selector: node.selector,
    snippet: node.snippet,
    explanation: node.explanation,
    line: item.line,
    message: item.message,
  };
  return Object.fromEntries(Object.entries(text).filter(([, value]) => value !== undefined));
}

/** Throws when a page was not measured: missing data must not look like a clean result. */
export function summarize(reports, commit) {
  if (reports.length === 0) throw new Error("No Lighthouse reports.");
  const findings = new Map();
  const pages = reports.map((report) => {
    const { pathname } = new URL(report.requestedUrl);
    if (report.runtimeError) {
      throw new Error(`${pathname} was not measured: ${report.runtimeError.message}`);
    }
    for (const [category, { auditRefs }] of Object.entries(report.categories)) {
      if (category === "performance") continue;
      for (const { id } of auditRefs) {
        const audit = report.audits[id];
        if (audit.scoreDisplayMode === "error") {
          throw new Error(`${pathname}: check ${id} failed to run.`);
        }
        if (audit.scoreDisplayMode !== "binary" || audit.score !== 0) continue;
        const key = `lighthouse:${id}`;
        const finding = findings.get(key) ?? {
          key,
          category,
          title: audit.title,
          description: audit.description,
          pages: [],
        };
        const items = audit.details?.items ?? [];
        finding.pages.push({
          path: pathname,
          total: items.length,
          examples: items.slice(0, maxItems).map(describeItem),
        });
        findings.set(key, finding);
      }
    }
    return {
      path: pathname,
      scores: Object.fromEntries(
        Object.entries(report.categories).map(([name, { score }]) => [name, score]),
      ),
      metrics: Object.fromEntries(metricIds.map((id) => [id, report.audits[id]?.displayValue])),
    };
  });
  return {
    commit,
    lighthouseVersion: reports[0].lighthouseVersion,
    pages,
    findings: [...findings.values()].toSorted((a, b) => a.key.localeCompare(b.key)),
  };
}

function main() {
  const [directory, output] = process.argv.slice(2);
  if (!directory || !output) throw new Error("Usage: audit-summary.mjs <reports> <output>");
  const reports = readdirSync(directory)
    .filter((name) => name.endsWith(".json"))
    .toSorted()
    .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")));
  const summary = summarize(reports, process.env.GITHUB_SHA ?? "local");
  writeFileSync(output, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`Pages: ${summary.pages.length}. Findings: ${summary.findings.length}.`);
  for (const { key, pages } of summary.findings) console.log(`- ${key} (${pages.length} pages)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
