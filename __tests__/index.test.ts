import { describe, expect, test } from "vitest";

import * as api from "../lib/index";

const EXPECTED_FUNCTIONS = [
  "catchUp",
  "checkRule",
  "describeRule",
  "isRecurrenceError",
  "lastOccurrence",
  "nextAfterCompletion",
  "nextOccurrence",
  "nextThreshold",
  "occurrencesBetween",
  "parseRule",
  "previousOccurrence",
  "ruleFromJson",
  "ruleToJson",
  "thresholdsBetween",
] as const;

describe("public entry point", () => {
  test("should expose exactly the surface of @handijit/recurrence 0.1.2", () => {
    expect(Object.keys(api).sort()).toEqual(
      [...EXPECTED_FUNCTIONS, "RecurrenceError"].sort()
    );
  });

  test("should expose every function as a function and the error as a class", () => {
    for (const name of EXPECTED_FUNCTIONS) {
      expect(typeof api[name], name).toBe("function");
    }
    expect(new api.RecurrenceError("x", "INVALID_RULE")).toBeInstanceOf(Error);
  });

  test("should keep the internal helpers off the surface", () => {
    for (const name of [
      "checkSnapshot",
      "snapshotOf",
      "neverOccurs",
      "skippedForEverFrom",
      "resolveCalendar",
      "occurrencesFrom",
      "readMoment",
    ]) {
      expect(name in api, name).toBe(false);
    }
  });

  test("should work through the barrel", () => {
    const rule = api.parseRule({
      schema: 1,
      frequency: "monthly",
      start: "2027-01-01",
      nonBusinessDay: { action: "forward" },
    });
    expect(
      api.nextOccurrence(rule as api.CalendarRule, "2027-01-01")?.date
    ).toBe("2027-01-04");
    expect(api.describeRule(rule)).toBe(
      "Her ayın 1'inde, 01.01.2027 tarihinden başlayarak, hafta sonuna ya da resmî tatile denk gelirse sonraki iş gününe alınır"
    );
    expect(
      api.nextThreshold(
        { schema: 1, meter: "km", every: 10_000, start: 0 },
        9_000
      )?.key
    ).toBe("km:10000");
  });
});
