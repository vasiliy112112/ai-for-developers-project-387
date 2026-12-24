import { describe, expect, it } from "vitest";
import { summarize } from "./audit-summary.mjs";

const passed = { score: 1, scoreDisplayMode: "binary", title: "Passed", description: "" };
const contrast = {
  score: 0,
  scoreDisplayMode: "binary",
  title: "Low contrast",
  description: "Text is hard to read.",
  details: { items: [{ node: { selector: "p.hint", explanation: "Contrast 3.1" } }] },
};
const slow = { score: 0, scoreDisplayMode: "numeric", title: "Slow", displayValue: "9 s" };

function report(path, audits, extra = {}) {
  return {
    requestedUrl: `http://127.0.0.1:3000${path}`,
    lighthouseVersion: "13.9.1",
    categories: {
      performance: { score: 0.5, auditRefs: [{ id: "largest-contentful-paint" }] },
      accessibility: { score: 0.9, auditRefs: [{ id: "color-contrast" }] },
      seo: { score: 1, auditRefs: [{ id: "meta-description" }] },
    },
    audits: {
      "largest-contentful-paint": slow,
      "color-contrast": passed,
      "meta-description": passed,
      ...audits,
    },
    ...extra,
  };
}

describe("summarize", () => {
  it("joins the same problem on several pages into one finding with a stable key", () => {
    const { findings } = summarize(
      [
        report("/", { "color-contrast": contrast }),
        report("/book?date=1", { "color-contrast": contrast }),
      ],
      "abc",
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      key: "lighthouse:color-contrast",
      category: "accessibility",
    });
    expect(findings[0].pages).toEqual([
      { path: "/", total: 1, examples: [{ selector: "p.hint", explanation: "Contrast 3.1" }] },
      { path: "/book", total: 1, examples: [{ selector: "p.hint", explanation: "Contrast 3.1" }] },
    ]);
  });

  it("reports speed without turning it into a finding", () => {
    const summary = summarize([report("/", {})], "abc");
    expect(summary.findings).toEqual([]);
    expect(summary.pages[0].metrics["largest-contentful-paint"]).toBe("9 s");
  });

  it("does not present missing data as a clean result", () => {
    expect(() => summarize([], "abc")).toThrow("No Lighthouse reports");
    expect(() =>
      summarize([report("/", {}, { runtimeError: { message: "page did not load" } })], "abc"),
    ).toThrow("page did not load");
    expect(() =>
      summarize([report("/", { "color-contrast": { scoreDisplayMode: "error" } })], "abc"),
    ).toThrow("color-contrast failed to run");
  });
});
