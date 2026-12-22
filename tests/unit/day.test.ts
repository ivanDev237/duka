import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayRangeInTimeZone, startOfDayInTimeZone } from "@/lib/domain/day";

describe("bornes de journée par fuseau horaire", () => {
  it("calcule le début de journée à Moroni (UTC+3)", () => {
    // 19 décembre 2026 23:30 à Moroni = 19 décembre 20:30 UTC.
    const date = new Date("2026-12-19T20:30:00.000Z");
    assert.equal(
      startOfDayInTimeZone(date, "Indian/Comoro").toISOString(),
      "2026-12-18T21:00:00.000Z",
    );
  });

  it("bascule de journée à minuit local", () => {
    // 20 décembre 2026 00:30 à Moroni = 19 décembre 21:30 UTC.
    const date = new Date("2026-12-19T21:30:00.000Z");
    assert.equal(
      startOfDayInTimeZone(date, "Indian/Comoro").toISOString(),
      "2026-12-19T21:00:00.000Z",
    );
  });

  it("renvoie une plage [start, end[ de 24 h", () => {
    const { start, end } = dayRangeInTimeZone(
      new Date("2026-12-19T12:00:00.000Z"),
      "Africa/Douala",
    );
    assert.equal(start.toISOString(), "2026-12-18T23:00:00.000Z");
    assert.equal(end.toISOString(), "2026-12-19T23:00:00.000Z");
    assert.equal(end.getTime() - start.getTime(), 24 * 60 * 60 * 1000);
  });
});
