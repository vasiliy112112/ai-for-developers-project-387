import { describe, expect, it } from "vitest";
import { countAttempts } from "./agent-budget.mjs";

const run = (id, title, attempt = 1) => ({
  id,
  run_number: id,
  run_attempt: attempt,
  display_title: title,
});
const current = (id, attempt = 1) => ({ id, runNumber: id, attempt, number: 12 });

describe("countAttempts", () => {
  it("counts the first request even when the history does not list it yet", () => {
    expect(countAttempts([], current(5))).toBe(1);
  });

  it("does not count the current run twice", () => {
    expect(countAttempts([run(5, "agent PR #12")], current(5))).toBe(1);
  });

  it("counts earlier requests on the same pull request only", () => {
    const runs = [
      run(1, "agent PR #12"),
      run(2, "agent PR #1"),
      run(3, "agent PR #123"),
      run(4, "agent issue #12"),
      run(5, "comment without a command"),
      run(6, "agent PR #12"),
    ];
    expect(countAttempts(runs, current(7))).toBe(3);
  });

  it("counts re-runs of earlier requests", () => {
    expect(countAttempts([run(1, "agent PR #12", 3)], current(2))).toBe(4);
  });

  it("counts re-runs of the current request", () => {
    expect(countAttempts([run(2, "agent PR #12", 3)], current(2, 3))).toBe(3);
  });

  it("ignores requests that came after the first attempt of the current one", () => {
    expect(countAttempts([run(1, "agent PR #12"), run(3, "agent PR #12")], current(2))).toBe(2);
  });

  it("counts later requests when an old request is re-run", () => {
    const runs = [run(1, "agent PR #12", 2), run(2, "agent PR #12"), run(3, "agent PR #12")];
    expect(countAttempts(runs, current(1, 2))).toBe(4);
  });
});
