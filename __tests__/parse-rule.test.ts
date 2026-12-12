import { describe, expect, test } from "vitest";

import { isRecurrenceError, parseRule, RecurrenceError } from "../lib/index";
import type { CalendarRule, MeterRule } from "../lib/index";

const catchError = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected a throw");
};

describe("parseRule", () => {
  test("should rebuild a calendar rule in the canonical field order, its lists sorted without repeats", () => {
    const parsed = parseRule({
      nonBusinessDay: {
        halfDays: "holiday",
        weekend: [7, 6],
        action: "forward",
      },
      except: ["2027-03-01", "2027-02-01", "2027-03-01"],
      end: { count: 3 },
      monthDays: ["last", 15, 1, 15],
      time: "09:00",
      start: "2027-01-01",
      interval: 2,
      frequency: "monthly",
      schema: 1,
    });
    expect(JSON.stringify(parsed)).toBe(
      JSON.stringify({
        schema: 1,
        frequency: "monthly",
        interval: 2,
        start: "2027-01-01",
        time: "09:00",
        monthDays: [1, 15, "last"],
        end: { count: 3 },
        except: ["2027-02-01", "2027-03-01"],
        nonBusinessDay: {
          action: "forward",
          weekend: [6, 7],
          halfDays: "holiday",
        },
      })
    );
  });

  test("should keep every other calendar field in its place", () => {
    const weekly = parseRule({
      schema: 1,
      frequency: "weekly",
      start: "2027-01-01",
      weekdays: [5, 1, 5],
      end: { until: "2027-12-31" },
      nonBusinessDay: { action: "skip" },
    });
    expect(weekly).toEqual({
      schema: 1,
      frequency: "weekly",
      start: "2027-01-01",
      weekdays: [1, 5],
      end: { until: "2027-12-31" },
      nonBusinessDay: { action: "skip" },
    });
    const yearly = parseRule({
      month: 3,
      nthWeekday: { weekday: 7, nth: -1 },
      start: "2027-01-01",
      frequency: "yearly",
      schema: 1,
    });
    expect(JSON.stringify(yearly)).toBe(
      '{"schema":1,"frequency":"yearly","start":"2027-01-01","nthWeekday":{"nth":-1,"weekday":7},"month":3}'
    );
  });

  test("should rebuild a meter rule", () => {
    expect(
      JSON.stringify(
        parseRule({
          end: { until: 50_000 },
          start: 0,
          every: 10_000,
          meter: "km",
          schema: 1,
        })
      )
    ).toBe(
      '{"schema":1,"meter":"km","every":10000,"start":0,"end":{"until":50000}}'
    );
    expect(parseRule({ schema: 1, meter: "hour", every: 5, start: 1 })).toEqual(
      {
        schema: 1,
        meter: "hour",
        every: 5,
        start: 1,
      }
    );
  });

  test("should return a new, deeply frozen object and leave the input alone", () => {
    const input: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      start: "2027-01-01",
      monthDays: [15, 1],
      nthWeekday: undefined,
      end: { count: 2 },
      except: ["2027-02-01"],
      nonBusinessDay: { action: "skip", weekend: [7] },
    };
    const parsed = parseRule(input) as CalendarRule;
    expect(parsed).not.toBe(input);
    expect(input.monthDays).toEqual([15, 1]);
    expect("nthWeekday" in parsed).toBe(false);
    for (const part of [
      parsed,
      parsed.monthDays,
      parsed.end,
      parsed.except,
      parsed.nonBusinessDay,
      parsed.nonBusinessDay?.weekend,
    ]) {
      expect(Object.isFrozen(part)).toBe(true);
    }
    const yearly = parseRule({
      schema: 1,
      frequency: "yearly",
      start: "2027-01-01",
      nthWeekday: { nth: 1, weekday: 1 },
    }) as CalendarRule;
    expect(Object.isFrozen(yearly.nthWeekday)).toBe(true);
    const meterRule = parseRule({
      schema: 1,
      meter: "km",
      every: 1,
      start: 0,
      end: { count: 1 },
    }) as MeterRule;
    expect(Object.isFrozen(meterRule) && Object.isFrozen(meterRule.end)).toBe(
      true
    );
  });

  test("should read the value once, as its JSON", () => {
    let reads = 0;
    const rule = {
      schema: 1,
      frequency: "daily",
      get start(): string {
        reads += 1;
        return reads === 1 ? "2027-01-01" : "not a day";
      },
    };
    expect(parseRule(rule)).toEqual({
      schema: 1,
      frequency: "daily",
      start: "2027-01-01",
    });
    expect(reads).toBe(1);
  });

  test("should throw a RecurrenceError with every issue and the first one's sentence", () => {
    const error = catchError(() =>
      parseRule({
        schema: 1,
        frequency: "daily",
        start: "2027-01-01",
        interval: 0,
        time: "x",
      })
    );
    expect(error).toBeInstanceOf(RecurrenceError);
    expect(isRecurrenceError(error)).toBe(true);
    expect(error).toMatchObject({
      name: "RecurrenceError",
      code: "INVALID_RULE",
      message: "Tekrar aralığı 1 ile 999 arasında bir tam sayı olmalı.",
      issues: [{ path: "interval" }, { path: "time" }],
    });
    expect(catchError(() => parseRule(undefined))).toMatchObject({
      code: "INVALID_RULE",
      issues: [{ code: "NOT_AN_OBJECT" }],
    });
  });
});
