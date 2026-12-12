import { describe, expect, test } from "vitest";

import { previousOccurrence } from "../lib/index";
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

describe("previousOccurrence", () => {
  test("from a day: the last one on that day or before", () => {
    expect(previousOccurrence(rule({}), "2027-01-11")?.date).toBe("2027-01-11");
    expect(previousOccurrence(rule({}), "2027-01-10")?.date).toBe("2027-01-04");
    expect(previousOccurrence(rule({}), "2027-01-03")).toBeNull();
  });

  test("from an instant: the last one that started at it or before", () => {
    expect(previousOccurrence(rule({}), "2027-01-11T06:00:00.000Z")?.date).toBe(
      "2027-01-11"
    );
    expect(previousOccurrence(rule({}), "2027-01-11T05:59:59.999Z")?.date).toBe(
      "2027-01-04"
    );
    expect(
      previousOccurrence(rule({}), Date.parse("2027-01-04T05:59:59.999Z"))
    ).toBeNull();
  });

  test("up to the end of the series", () => {
    expect(
      previousOccurrence(rule({ end: { until: "2027-01-20" } }), "2027-06-01")
        ?.date
    ).toBe("2027-01-18");
    expect(
      previousOccurrence(rule({ start: "9998-12-28" }), "9999-12-31")?.date
    ).toBe("9998-12-28");
    expect(
      previousOccurrence(
        rule({ start: "9998-12-28" }),
        Date.parse("9999-12-30T00:00:00.000Z")
      )?.date
    ).toBe("9998-12-28");
  });

  test("with a move back: an occurrence planned after the day can land on it", () => {
    // The 1st of each month, moved back: 1 May 2027 (Saturday, Labour Day) is on 30 April.
    const payday = rule({
      frequency: "monthly",
      weekdays: undefined,
      monthDays: [1],
      start: "2027-01-01",
      nonBusinessDay: { action: "backward" },
    });
    expect(previousOccurrence(payday, "2027-04-30")?.planned).toBe(
      "2027-05-01"
    );
    expect(previousOccurrence(payday, "2027-04-29")?.planned).toBe(
      "2027-04-01"
    );
    // An end date bounds what can still move back.
    const ending = { ...payday, end: { until: "2027-04-01" } };
    expect(previousOccurrence(ending, "2027-06-01")?.planned).toBe(
      "2027-04-01"
    );
  });

  test("with a move forward: an occurrence planned before the day can land after it", () => {
    const rent = rule({
      frequency: "monthly",
      weekdays: undefined,
      monthDays: [1],
      start: "2027-01-01",
      nonBusinessDay: { action: "forward" },
    });
    // 1 May 2027 moves to Monday 3 May: on 2 May the last one is April's.
    expect(previousOccurrence(rent, "2027-05-02")?.planned).toBe("2027-04-01");
    expect(previousOccurrence(rent, "2027-05-03")?.planned).toBe("2027-05-01");
  });

  test("a counted rule from its start", () => {
    const counted = rule({ end: { count: 3 } });
    expect(previousOccurrence(counted, "2027-12-31")?.date).toBe("2027-01-18");
    expect(previousOccurrence(counted, "2027-01-12")?.date).toBe("2027-01-11");
  });
});

describe("previousOccurrence: where the walk starts", () => {
  test("backward: from before the start, the first day if it moved back onto it", () => {
    // Saturday 2 January 2027 moves back to Thursday 31 December 2026.
    const fromSaturday = rule({
      start: "2027-01-02",
      weekdays: undefined,
      nonBusinessDay: { action: "backward" },
    });
    expect(previousOccurrence(fromSaturday, "2026-12-31")).toMatchObject({
      planned: "2027-01-02",
      date: "2026-12-31",
    });
    expect(previousOccurrence(fromSaturday, "2026-12-30")).toBeNull();
  });

  test("a counted rule from an instant before its first one", () => {
    expect(
      previousOccurrence(
        rule({ end: { count: 3 } }),
        "2027-01-04T05:59:59.999Z"
      )
    ).toBeNull();
  });

  test("a time zone option that is not an object is a programmer's error", () => {
    expect(() =>
      previousOccurrence(rule({}), "2027-01-04", null as unknown as undefined)
    ).toThrow(
      new TypeError("previousOccurrence: expected options as an object")
    );
  });
});

describe("previousOccurrence: several days a week", () => {
  test("the days of the week after the point are passed over", () => {
    const twice = rule({ weekdays: [1, 5] });
    // Tuesday 12 January 2027: Monday the 11th, not Friday the 15th.
    expect(previousOccurrence(twice, "2027-01-12")?.date).toBe("2027-01-11");
  });
});
