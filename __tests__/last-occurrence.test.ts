import { describe, expect, test } from "vitest";

import { lastOccurrence } from "../lib/index";
import type { CalendarRule } from "../lib/index";

const rule = (fields: Partial<CalendarRule>): CalendarRule =>
  ({
    schema: 1,
    frequency: "weekly",
    start: "2027-01-04",
    weekdays: [1],
    time: "09:00",
    ...fields,
  }) as CalendarRule;

describe("lastOccurrence", () => {
  test("the end of a counted or dated rule; null for one that never ends", () => {
    expect(lastOccurrence(rule({ end: { count: 3 } }))?.date).toBe(
      "2027-01-18"
    );
    expect(lastOccurrence(rule({ end: { until: "2027-01-31" } }))?.date).toBe(
      "2027-01-25"
    );
    expect(lastOccurrence(rule({}))).toBeNull();
  });

  test("null when every occurrence is excluded", () => {
    expect(
      lastOccurrence(
        rule({ end: { until: "2027-01-10" }, except: ["2027-01-04"] })
      )
    ).toBeNull();
  });

  test("a dated rule's last one, moved past its end date", () => {
    const rent = rule({
      frequency: "monthly",
      weekdays: undefined,
      start: "2027-01-01",
      monthDays: [1],
      end: { until: "2027-05-01" },
      nonBusinessDay: { action: "forward" },
    });
    expect(lastOccurrence(rent)).toMatchObject({
      planned: "2027-05-01",
      date: "2027-05-03",
    });
    const back = {
      ...rent,
      nonBusinessDay: { action: "backward" },
    } as CalendarRule;
    expect(lastOccurrence(back)).toMatchObject({
      planned: "2027-05-01",
      date: "2027-04-30",
    });
  });

  test("a counted rule that would run past the holiday calendar stops at its count", () => {
    const counted = rule({
      start: "2035-12-03",
      end: { count: 2 },
      nonBusinessDay: { action: "forward" },
    });
    expect(lastOccurrence(counted)?.date).toBe("2035-12-10");
  });
});
