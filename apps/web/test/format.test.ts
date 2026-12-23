import { describe, expect, it } from "vitest";
import { formatMeeting } from "../src/format";

describe("formatMeeting", () => {
  it("shows the date and times in the owner's time zone even for UTC instants", () => {
    expect(formatMeeting("2026-12-24T21:30:00Z", "2026-12-24T22:00:00Z", "Europe/Moscow")).toBe(
      "пятница, 25 декабря 2026 г., 00:30–01:00",
    );
  });
});
