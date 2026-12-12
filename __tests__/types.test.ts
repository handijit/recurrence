import { describe, expect, expectTypeOf, test } from "vitest";

import {
  catchUp,
  checkRule,
  isRecurrenceError,
  nextOccurrence,
  nextThreshold,
  occurrencesBetween,
  parseRule,
  RecurrenceError,
} from "../lib/index";
import type {
  CalendarRule,
  CatchUpResult,
  MeterRule,
  MeterThreshold,
  Occurrence,
  RecurrenceErrorCode,
  RecurrenceRule,
  RuleIssue,
} from "../lib/index";

const daily: CalendarRule = {
  schema: 1,
  frequency: "daily",
  start: "2027-01-01",
};
const km: MeterRule = { schema: 1, meter: "km", every: 10_000, start: 0 };

describe("type surface", () => {
  test("should type each result", () => {
    expectTypeOf(checkRule({})).toEqualTypeOf<RuleIssue[]>();
    expectTypeOf(parseRule(daily)).toEqualTypeOf<RecurrenceRule>();
    expectTypeOf(
      occurrencesBetween(daily, "2027-01-01", "2027-01-02")
    ).toEqualTypeOf<Occurrence[]>();
    expectTypeOf(
      nextOccurrence(daily, new Date())
    ).toEqualTypeOf<Occurrence | null>();
    expectTypeOf(
      catchUp(daily, { since: 0, now: 1 })
    ).toEqualTypeOf<CatchUpResult>();
    expectTypeOf(nextThreshold(km, 0)).toEqualTypeOf<MeterThreshold | null>();
    expectTypeOf(
      new RecurrenceError("x", "INVALID_RULE").code
    ).toEqualTypeOf<RecurrenceErrorCode>();
  });

  test("should narrow an unknown error", () => {
    const error: unknown = new RecurrenceError("x", "INVALID_RULE");
    if (isRecurrenceError(error)) {
      expectTypeOf(error).toEqualTypeOf<RecurrenceError>();
      expectTypeOf(error.issues).toEqualTypeOf<readonly RuleIssue[]>();
    }
    expect(isRecurrenceError(error)).toBe(true);
  });

  test("should keep the two kinds of rule apart", () => {
    // @ts-expect-error a meter rule is not a calendar rule
    expect(() => nextOccurrence(km, "2027-01-01")).toThrow(TypeError);
    // @ts-expect-error a calendar rule is not a meter rule
    expect(() => nextThreshold(daily, 0)).toThrow(TypeError);
    // @ts-expect-error since and now are required
    expect(() => catchUp(daily, {})).toThrow(TypeError);
    const two: CalendarRule = {
      // @ts-expect-error the schema is 1
      schema: 2,
      frequency: "daily",
      start: "2027-01-01",
    };
    expect(checkRule(two)[0]?.code).toBe("UNSUPPORTED_SCHEMA");
  });
});
