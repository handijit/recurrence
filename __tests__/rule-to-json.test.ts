import { describe, expect, test } from "vitest";

import { isRecurrenceError, ruleToJson } from "../lib/index";
import type { CalendarRule } from "../lib/index";

describe("ruleToJson", () => {
  test("should write equal rules as the same text", () => {
    const one: CalendarRule = {
      schema: 1,
      frequency: "weekly",
      start: "2027-01-01",
      weekdays: [5, 1],
    };
    const other = {
      weekdays: [1, 5, 1],
      start: "2027-01-01",
      frequency: "weekly",
      schema: 1,
    } as CalendarRule;
    expect(ruleToJson(one)).toBe(
      '{"schema":1,"frequency":"weekly","start":"2027-01-01","weekdays":[1,5]}'
    );
    expect(ruleToJson(other)).toBe(ruleToJson(one));
    expect(ruleToJson({ schema: 1, meter: "km", every: 5, start: 0 })).toBe(
      '{"schema":1,"meter":"km","every":5,"start":0}'
    );
  });

  test("should refuse an invalid rule", () => {
    let error: unknown;
    try {
      ruleToJson({ schema: 1, frequency: "daily", start: "2027-02-30" });
    } catch (caught) {
      error = caught;
    }
    expect(isRecurrenceError(error) && error.issues[0]?.code).toBe(
      "INVALID_DATE"
    );
  });
});
