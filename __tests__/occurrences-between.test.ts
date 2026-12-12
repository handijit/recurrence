import { describe, expect, test } from "vitest";

import { isRecurrenceError, occurrencesBetween } from "../lib/index";
import type { CalendarRule, Occurrence } from "../lib/index";

const dates = (list: readonly Occurrence[]): string[] =>
  list.map((occurrence) => occurrence.date);
const moves = (list: readonly Occurrence[]): string[] =>
  list.map(({ planned, date }) =>
    planned === date ? date : `${planned}>${date}`
  );

const rule = (fields: Partial<CalendarRule>): CalendarRule =>
  ({
    schema: 1,
    frequency: "daily",
    start: "2027-01-01",
    ...fields,
  }) as CalendarRule;

const catchError = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected a throw");
};

describe("occurrencesBetween: the four frequencies", () => {
  test("daily: every N days from the start", () => {
    expect(
      dates(
        occurrencesBetween(rule({ interval: 3 }), "2027-01-02", "2027-01-12")
      )
    ).toEqual(["2027-01-04", "2027-01-07", "2027-01-10"]);
  });

  test("weekly: the weekdays of every Nth week, the week of the start first", () => {
    // 2027-01-06 is a Wednesday; its week starts on Monday 4 January, and Monday the 4th is
    // before the start.
    const weekly = rule({
      frequency: "weekly",
      interval: 2,
      start: "2027-01-06",
      weekdays: [1, 3, 5],
    });
    expect(
      dates(occurrencesBetween(weekly, "2027-01-01", "2027-01-31"))
    ).toEqual([
      "2027-01-06",
      "2027-01-08",
      "2027-01-18",
      "2027-01-20",
      "2027-01-22",
    ]);
  });

  test("weekly: the weekday of the start by default", () => {
    expect(
      dates(
        occurrencesBetween(
          rule({ frequency: "weekly" }),
          "2027-01-01",
          "2027-01-20"
        )
      )
    ).toEqual(["2027-01-01", "2027-01-08", "2027-01-15"]);
  });

  test("monthly: the day of the start by default, the last day where a month is shorter", () => {
    const monthly = rule({ frequency: "monthly", start: "2027-01-31" });
    expect(
      dates(occurrencesBetween(monthly, "2027-01-01", "2027-05-31"))
    ).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
      "2027-05-31",
    ]);
  });

  test("monthly: several month days, the last day, no repeat where they fall together", () => {
    const monthly = rule({
      frequency: "monthly",
      monthDays: [1, 15, 30, "last"],
    });
    expect(
      dates(occurrencesBetween(monthly, "2027-02-01", "2027-03-31"))
    ).toEqual([
      "2027-02-01",
      "2027-02-15",
      "2027-02-28",
      "2027-03-01",
      "2027-03-15",
      "2027-03-30",
      "2027-03-31",
    ]);
  });

  test("monthly: every N months, counted from the month of the start", () => {
    const quarterly = rule({
      frequency: "monthly",
      interval: 3,
      start: "2027-02-10",
    });
    expect(
      dates(occurrencesBetween(quarterly, "2027-01-01", "2027-12-31"))
    ).toEqual(["2027-02-10", "2027-05-10", "2027-08-10", "2027-11-10"]);
  });

  test("monthly: the nth weekday and the last one", () => {
    const first = rule({
      frequency: "monthly",
      nthWeekday: { nth: 1, weekday: 1 },
    });
    // The first Monday: January 2027 starts on a Friday.
    expect(
      dates(occurrencesBetween(first, "2027-01-01", "2027-03-31"))
    ).toEqual(["2027-01-04", "2027-02-01", "2027-03-01"]);
    const fourth = rule({
      frequency: "monthly",
      nthWeekday: { nth: 4, weekday: 5 },
    });
    expect(
      dates(occurrencesBetween(fourth, "2027-01-01", "2027-02-28"))
    ).toEqual(["2027-01-22", "2027-02-26"]);
    const last = rule({
      frequency: "monthly",
      nthWeekday: { nth: -1, weekday: 7 },
    });
    expect(dates(occurrencesBetween(last, "2027-01-01", "2027-03-31"))).toEqual(
      ["2027-01-31", "2027-02-28", "2027-03-28"]
    );
  });

  test("yearly: the month and day of the start, 29 February on the 28th in other years", () => {
    const leap = rule({ frequency: "yearly", start: "2024-02-29" });
    expect(dates(occurrencesBetween(leap, "2024-01-01", "2028-12-31"))).toEqual(
      ["2024-02-29", "2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]
    );
  });

  test("yearly: a month of its own, its days or its nth weekday, every N years", () => {
    // The month comes before the start's in the first year, so the first one is a year later.
    const march = rule({
      frequency: "yearly",
      start: "2027-06-01",
      month: 3,
      nthWeekday: { nth: -1, weekday: 7 },
      interval: 2,
    });
    expect(
      dates(occurrencesBetween(march, "2027-01-01", "2032-12-31"))
    ).toEqual(["2029-03-25", "2031-03-30"]);
    const days = rule({ frequency: "yearly", month: 4, monthDays: [15, 31] });
    expect(dates(occurrencesBetween(days, "2027-01-01", "2027-12-31"))).toEqual(
      ["2027-04-15", "2027-04-30"]
    );
  });

  test("should give every occurrence its key, planned day, day, time and instant", () => {
    const [occurrence] = occurrencesBetween(
      rule({ time: "09:15" }),
      "2027-01-01",
      "2027-01-01"
    );
    expect(occurrence).toEqual({
      key: "2027-01-01",
      planned: "2027-01-01",
      date: "2027-01-01",
      time: "09:15",
      at: "2027-01-01T06:15:00.000Z",
    });
    expect(Object.isFrozen(occurrence)).toBe(true);
    const [allDay] = occurrencesBetween(rule({}), "2027-01-01", "2027-01-01");
    expect(allDay?.time).toBeNull();
    expect(allDay?.at).toBe("2026-12-31T21:00:00.000Z");
  });
});

describe("occurrencesBetween: ends and exclusions", () => {
  test("a count stops after that many occurrences", () => {
    expect(
      dates(
        occurrencesBetween(
          rule({ end: { count: 3 } }),
          "2027-01-02",
          "2027-12-31"
        )
      )
    ).toEqual(["2027-01-02", "2027-01-03"]);
  });

  test("an end date bounds the planned days", () => {
    expect(
      dates(
        occurrencesBetween(
          rule({ end: { until: "2027-01-03" } }),
          "2027-01-01",
          "2027-12-31"
        )
      )
    ).toEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
  });

  test("an excluded day does not happen, and the count runs on past it", () => {
    const counted = rule({
      end: { count: 3 },
      except: ["2027-01-02", "2026-12-31"],
    });
    expect(
      dates(occurrencesBetween(counted, "2027-01-01", "2027-12-31"))
    ).toEqual(["2027-01-01", "2027-01-03", "2027-01-04"]);
  });
});

describe("occurrencesBetween: weekends and public holidays", () => {
  test("forward: to the next business day, past the weekend and the holidays", () => {
    // 1 January 2027 is a public holiday and a Friday; 1 May a Saturday and a holiday.
    const rent = rule({
      frequency: "monthly",
      nonBusinessDay: { action: "forward" },
    });
    expect(moves(occurrencesBetween(rent, "2027-01-01", "2027-06-30"))).toEqual(
      [
        "2027-01-01>2027-01-04",
        "2027-02-01",
        "2027-03-01",
        "2027-04-01",
        "2027-05-01>2027-05-03",
        "2027-06-01",
      ]
    );
  });

  test("backward: to the business day before, also across the start of the range", () => {
    const payday = rule({
      frequency: "monthly",
      monthDays: [1],
      nonBusinessDay: { action: "backward" },
    });
    // 1 January moves back to 31 December 2026, before the start: it still is the first.
    expect(
      moves(occurrencesBetween(payday, "2026-12-01", "2027-05-31"))
    ).toEqual([
      "2027-01-01>2026-12-31",
      "2027-02-01",
      "2027-03-01",
      "2027-04-01",
      "2027-05-01>2027-04-30",
    ]);
    // A day after the range that moves back into it is found.
    expect(
      moves(occurrencesBetween(payday, "2027-04-15", "2027-04-30"))
    ).toEqual(["2027-05-01>2027-04-30"]);
  });

  test("skip: the day drops out, and a count is of the days that happen", () => {
    // Fridays from 19 April 2027; 23 April is a public holiday.
    const course = rule({
      frequency: "weekly",
      start: "2027-04-19",
      weekdays: [5],
      end: { count: 3 },
      nonBusinessDay: { action: "skip", weekend: [] },
    });
    expect(
      dates(occurrencesBetween(course, "2027-04-01", "2027-06-30"))
    ).toEqual(["2027-04-30", "2027-05-07", "2027-05-14"]);
  });

  test("a weekend of the company's own, and public holidays only", () => {
    // Sundays only off: Saturday 1 May is still Labour Day.
    const sundays = rule({
      frequency: "monthly",
      start: "2027-05-01",
      nonBusinessDay: { action: "forward", weekend: [7] },
    });
    expect(
      moves(occurrencesBetween(sundays, "2027-05-01", "2027-08-31"))
    ).toEqual([
      "2027-05-01>2027-05-03",
      "2027-06-01",
      "2027-07-01",
      "2027-08-01>2027-08-02",
    ]);
    const holidaysOnly = rule({
      frequency: "monthly",
      start: "2027-05-01",
      nonBusinessDay: { action: "forward", weekend: [] },
    });
    expect(
      moves(occurrencesBetween(holidaysOnly, "2027-05-01", "2027-08-31"))
    ).toEqual([
      "2027-05-01>2027-05-02",
      "2027-06-01",
      "2027-07-01",
      "2027-08-01",
    ]);
  });

  test("an eve counts as a working day unless halfDays says it is a holiday", () => {
    // 28 October 2027 (Thursday) is the eve of Republic Day: off from 13:00.
    const eve = rule({ start: "2027-10-28", end: { count: 1 } });
    expect(
      moves(
        occurrencesBetween(
          { ...eve, nonBusinessDay: { action: "forward" } },
          "2027-10-01",
          "2027-11-30"
        )
      )
    ).toEqual(["2027-10-28"]);
    expect(
      moves(
        occurrencesBetween(
          {
            ...eve,
            nonBusinessDay: { action: "forward", halfDays: "holiday" },
          },
          "2027-10-01",
          "2027-11-30"
        )
      )
    ).toEqual(["2027-10-28>2027-11-01"]);
  });

  test("days moved together keep their own keys, in the order they were planned", () => {
    const daily = rule({
      start: "2027-01-01",
      nonBusinessDay: { action: "forward" },
    });
    expect(
      occurrencesBetween(daily, "2027-01-01", "2027-01-04").map(
        ({ key, date }) => [key, date]
      )
    ).toEqual([
      ["2027-01-01", "2027-01-04"],
      ["2027-01-02", "2027-01-04"],
      ["2027-01-03", "2027-01-04"],
      ["2027-01-04", "2027-01-04"],
    ]);
  });

  test("a day the holiday calendar does not cover is a RecurrenceError the user can act on", () => {
    const later = rule({
      start: "2035-12-01",
      frequency: "monthly",
      nonBusinessDay: { action: "forward" },
    });
    const error = catchError(() =>
      occurrencesBetween(later, "2035-12-01", "2036-02-28")
    );
    expect(isRecurrenceError(error)).toBe(true);
    expect(error).toMatchObject({
      code: "OUTSIDE_HOLIDAY_CALENDAR",
      message:
        "2036-01-01 için resmî tatil takvimi yok (takvim 1981-03-19 ile 2035-12-31 arasını kapsıyor). Tatile göre kaydırmayı kapatın ya da bu aralıkta bir tarih seçin.",
      issues: [],
    });
    // Up to the edge it answers (Saturday 1 December 2035, then the feast's Monday 3 December), and
    // a rule without holiday handling has no edge.
    expect(
      dates(occurrencesBetween(later, "2035-12-01", "2035-12-31"))
    ).toEqual(["2035-12-04"]);
    expect(
      dates(
        occurrencesBetween(
          { ...later, nonBusinessDay: undefined },
          "2036-01-01",
          "2036-01-31"
        )
      )
    ).toEqual(["2036-01-01"]);
  });

  test("a move that walks out of the calendar is the same RecurrenceError", () => {
    // 31 December 2035 is a Monday; from Saturday the 29th backward is inside, but a Sunday
    // planned before the calendar's first day is not.
    const early = rule({
      start: "1981-03-15",
      nonBusinessDay: { action: "forward" },
    });
    expect(
      isRecurrenceError(
        catchError(() => occurrencesBetween(early, "1981-03-15", "1981-03-20"))
      )
    ).toBe(true);
    const edge = rule({
      start: "1981-03-21",
      frequency: "weekly",
      weekdays: [6],
      nonBusinessDay: { action: "backward" },
    });
    // Saturday 21 March 1981 moves back to Friday the 20th, inside the calendar.
    expect(dates(occurrencesBetween(edge, "1981-03-01", "1981-03-21"))).toEqual(
      ["1981-03-20"]
    );
    const walkOut = rule({
      start: "1981-03-22",
      frequency: "weekly",
      weekdays: [7],
      nonBusinessDay: { action: "backward", weekend: [1, 2, 3, 4, 5, 6] },
    });
    // With every day but Sunday off, Sunday the 22nd is a business day; no move needed.
    expect(
      dates(occurrencesBetween(walkOut, "1981-03-01", "1981-03-22"))
    ).toEqual(["1981-03-22"]);
    // With Thursday to Saturday off, Saturday the 21st moves back past the calendar's first day.
    const pastFirst = rule({
      start: "1981-03-21",
      end: { count: 1 },
      nonBusinessDay: { action: "backward", weekend: [4, 5, 6] },
    });
    expect(
      catchError(() =>
        occurrencesBetween(pastFirst, "1981-03-01", "1981-03-31")
      )
    ).toMatchObject({
      code: "OUTSIDE_HOLIDAY_CALENDAR",
      message: expect.stringMatching(
        /^1981-03-21 için resmî tatil takvimi yok/
      ),
    });
    // And with Monday off too, Saturday 29 December 2035 moves forward past its last day.
    const pastLast = rule({
      start: "2035-12-29",
      end: { count: 1 },
      nonBusinessDay: { action: "forward", weekend: [1, 6, 7] },
    });
    expect(
      catchError(() => occurrencesBetween(pastLast, "2035-12-01", "2035-12-31"))
    ).toMatchObject({ code: "OUTSIDE_HOLIDAY_CALENDAR" });
  });
});

describe("occurrencesBetween: bounds and arguments", () => {
  test("an empty range, a range before the start, an inverted range", () => {
    expect(occurrencesBetween(rule({}), "2026-01-01", "2026-12-31")).toEqual(
      []
    );
    expect(occurrencesBetween(rule({}), "2027-01-05", "2027-01-04")).toEqual(
      []
    );
  });

  test("the limit keeps the earliest; the next page starts the day after the last", () => {
    const first = occurrencesBetween(rule({}), "2027-01-01", "2027-12-31", {
      limit: 2,
    });
    expect(dates(first)).toEqual(["2027-01-01", "2027-01-02"]);
    expect(
      dates(
        occurrencesBetween(rule({}), "2027-01-03", "2027-12-31", { limit: 1 })
      )
    ).toEqual(["2027-01-03"]);
    expect(
      occurrencesBetween(rule({}), "2027-01-01", "2029-12-31")
    ).toHaveLength(1_000);
  });

  test("the series ends with the year 9998", () => {
    const end = rule({ start: "9998-12-30" });
    expect(dates(occurrencesBetween(end, "9998-12-01", "9999-12-31"))).toEqual([
      "9998-12-30",
      "9998-12-31",
    ]);
    // Monday 27 December 9998: the Friday and the Saturday of that week, nothing after.
    const weekly = rule({
      frequency: "weekly",
      start: "9998-12-21",
      weekdays: [1, 5, 6, 7],
    });
    expect(
      dates(occurrencesBetween(weekly, "9998-12-25", "9999-12-31"))
    ).toEqual(["9998-12-25", "9998-12-26", "9998-12-27", "9998-12-28"]);
    const monthly = rule({ frequency: "monthly", start: "9998-11-30" });
    expect(
      dates(occurrencesBetween(monthly, "9998-11-01", "9999-12-31"))
    ).toEqual(["9998-11-30", "9998-12-30"]);
    const yearly = rule({ frequency: "yearly", start: "9997-06-01" });
    expect(
      dates(occurrencesBetween(yearly, "9997-01-01", "9999-12-31"))
    ).toEqual(["9997-06-01", "9998-06-01"]);
    const daily = rule({ interval: 2, start: "9998-12-28" });
    expect(
      dates(occurrencesBetween(daily, "9998-12-01", "9999-12-31"))
    ).toEqual(["9998-12-28", "9998-12-30"]);
  });

  test("the first rule days are those of 1900", () => {
    expect(
      dates(
        occurrencesBetween(
          rule({ frequency: "weekly", start: "1900-01-01" }),
          "0001-01-01",
          "1900-01-15"
        )
      )
    ).toEqual(["1900-01-01", "1900-01-08", "1900-01-15"]);
  });

  test("should refuse a bad rule as a RecurrenceError and bad arguments as programmer's errors", () => {
    expect(
      isRecurrenceError(
        catchError(() =>
          occurrencesBetween(rule({ interval: 0 }), "2027-01-01", "2027-01-02")
        )
      )
    ).toBe(true);
    expect(() =>
      occurrencesBetween(
        {
          schema: 1,
          meter: "km",
          every: 1,
          start: 0,
        } as unknown as CalendarRule,
        "2027-01-01",
        "2027-01-02"
      )
    ).toThrow(
      new TypeError(
        "occurrencesBetween: expected a calendar rule (one with a frequency), received a meter rule"
      )
    );
    expect(() =>
      occurrencesBetween(rule({}), 20270101 as unknown as string, "2027-01-02")
    ).toThrow(
      new TypeError(
        'occurrencesBetween: expected from as a calendar day like "2026-11-12", received number'
      )
    );
    expect(() =>
      occurrencesBetween(rule({}), "2027-01-01", "2027-02-30")
    ).toThrow(
      new RangeError(
        'occurrencesBetween: expected to as a real calendar day like "2026-11-12", received "2027-02-30"'
      )
    );
    for (const limit of [0, 100_001, 1.5, Number.NaN, "10"]) {
      expect(() =>
        occurrencesBetween(rule({}), "2027-01-01", "2027-01-02", {
          limit: limit as number,
        })
      ).toThrow(RangeError);
    }
    expect(() =>
      occurrencesBetween(
        rule({}),
        "2027-01-01",
        "2027-01-02",
        null as unknown as undefined
      )
    ).toThrow(
      new TypeError("occurrencesBetween: expected options as an object")
    );
    expect(() =>
      occurrencesBetween(rule({}), "2027-01-01", "2027-01-02", {
        timeZone: "Mars/Olympus",
      })
    ).toThrow(
      new RangeError(
        'occurrencesBetween: unknown time zone "Mars/Olympus", expected an IANA name like "Europe/Istanbul"'
      )
    );
    expect(() =>
      occurrencesBetween(rule({}), "2027-01-01", "2027-01-02", {
        timeZone: 3 as unknown as string,
      })
    ).toThrow(
      new TypeError("occurrencesBetween: expected timeZone as a string")
    );
  });
});

describe("occurrencesBetween: where a walk starts and stops", () => {
  test("forward: a day planned before the range that moves into it is found", () => {
    // Saturday 1 May 2027 (Labour Day) moves to Monday the 3rd.
    const rent = rule({
      frequency: "monthly",
      nonBusinessDay: { action: "forward" },
    });
    expect(moves(occurrencesBetween(rent, "2027-05-03", "2027-06-30"))).toEqual(
      ["2027-05-01>2027-05-03", "2027-06-01"]
    );
    expect(moves(occurrencesBetween(rent, "2027-05-04", "2027-06-30"))).toEqual(
      ["2027-06-01"]
    );
  });

  test("forward: past the end date, only the days up to it are asked about", () => {
    // Daily up to Saturday 2 January 2027, moved forward: both weekend days land on Monday.
    const short = rule({
      start: "2026-12-30",
      end: { until: "2027-01-02" },
      nonBusinessDay: { action: "forward" },
    });
    expect(
      moves(occurrencesBetween(short, "2027-01-04", "2027-01-31"))
    ).toEqual(["2027-01-01>2027-01-04", "2027-01-02>2027-01-04"]);
    // The end date the calendar's last day: nothing past it is asked about.
    const edge = rule({
      start: "2035-12-29",
      end: { until: "2035-12-31" },
      nonBusinessDay: { action: "forward" },
    });
    expect(moves(occurrencesBetween(edge, "2036-01-01", "2036-12-31"))).toEqual(
      []
    );
  });

  test("backward: a range before the start finds the first day moved back into it", () => {
    // Saturday 2 January 2027 moves back to Thursday 31 December 2026 (1 January is a holiday).
    const fromSaturday = rule({
      frequency: "weekly",
      start: "2027-01-02",
      nonBusinessDay: { action: "backward", weekend: [6, 7] },
    });
    expect(
      moves(occurrencesBetween(fromSaturday, "2026-12-01", "2026-12-31"))
    ).toEqual(["2027-01-02>2026-12-31"]);
    expect(
      moves(occurrencesBetween(fromSaturday, "2026-12-01", "2026-12-30"))
    ).toEqual([]);
  });

  test("a rule on days the law later made holidays stops there", () => {
    // Yearly on 15 July, skipped on holidays: a holiday from 2017.
    const july = rule({
      frequency: "yearly",
      start: "2014-07-15",
      nonBusinessDay: { action: "skip" },
    });
    expect(dates(occurrencesBetween(july, "2010-01-01", "2040-12-31"))).toEqual(
      ["2014-07-15", "2015-07-15", "2016-07-15"]
    );
    // An end date before that is the end.
    expect(
      dates(
        occurrencesBetween(
          { ...july, end: { until: "2015-12-31" } },
          "2010-01-01",
          "2040-12-31"
        )
      )
    ).toEqual(["2014-07-15", "2015-07-15"]);
    expect(
      dates(
        occurrencesBetween(
          { ...july, end: { until: "2030-12-31" } },
          "2010-01-01",
          "2040-12-31"
        )
      )
    ).toEqual(["2014-07-15", "2015-07-15", "2016-07-15"]);
  });

  test("the same day of the year by an nth weekday is never a fixed holiday", () => {
    const easterish = rule({
      frequency: "yearly",
      start: "2027-01-01",
      month: 4,
      nthWeekday: { nth: 1, weekday: 1 },
      nonBusinessDay: { action: "skip" },
    });
    expect(
      dates(occurrencesBetween(easterish, "2027-01-01", "2028-12-31"))
    ).toEqual(["2027-04-05", "2028-04-03"]);
  });
});
