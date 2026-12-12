import { describe, expect, test } from "vitest";

import { isRecurrenceError, nextOccurrence } from "../lib/index";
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

describe("nextOccurrence", () => {
  test("from a day: the first one on that day or later", () => {
    // Mondays at 09:00 from 4 January 2027.
    expect(nextOccurrence(rule({}), "2027-01-04")?.date).toBe("2027-01-04");
    expect(nextOccurrence(rule({}), "2027-01-05")?.date).toBe("2027-01-11");
    expect(nextOccurrence(rule({}), "2020-01-01")?.date).toBe("2027-01-04");
  });

  test("from an instant: the first one that starts after it, in the company's time zone", () => {
    // 09:00 in Istanbul is 06:00 UTC.
    expect(
      nextOccurrence(rule({}), Date.parse("2027-01-04T05:59:59.999Z"))?.date
    ).toBe("2027-01-04");
    expect(
      nextOccurrence(rule({}), Date.parse("2027-01-04T06:00:00.000Z"))?.date
    ).toBe("2027-01-11");
    expect(
      nextOccurrence(rule({}), new Date("2027-01-04T06:00:00.000Z"))?.date
    ).toBe("2027-01-11");
    expect(nextOccurrence(rule({}), "2027-01-04T05:00:00.000Z")?.date).toBe(
      "2027-01-04"
    );
    // In New York it is still 01:00 on that Monday: 09:00 there is 14:00 UTC.
    expect(
      nextOccurrence(rule({}), "2027-01-04T06:00:00.000Z", {
        timeZone: "America/New_York",
      })?.at
    ).toBe("2027-01-04T14:00:00.000Z");
  });

  test("an all-day occurrence starts at 00:00 on its day", () => {
    const allDay = rule({ time: undefined });
    expect(nextOccurrence(allDay, "2027-01-03T20:59:59.999Z")?.date).toBe(
      "2027-01-04"
    );
    expect(nextOccurrence(allDay, "2027-01-03T21:00:00.000Z")?.date).toBe(
      "2027-01-11"
    );
  });

  test("across a clock change: an occurrence late on the day before can start on the instant's day", () => {
    // Daily at 23:30 in Pacific/Apia, which skipped 30 December 2011 entirely (UTC-10 to UTC+14).
    const apia = {
      schema: 1,
      frequency: "daily",
      start: "2011-12-28",
      time: "23:30",
    } as const;
    const options = { timeZone: "Pacific/Apia" };
    const next = nextOccurrence(apia, "2011-12-30T09:00:00.000Z", options);
    expect(next?.date).toBe("2011-12-29");
    expect(next?.at).toBe("2011-12-30T09:30:00.000Z");
  });

  test("null once the rule has ended", () => {
    expect(
      nextOccurrence(rule({ end: { count: 2 } }), "2027-01-12")
    ).toBeNull();
    expect(
      nextOccurrence(rule({ end: { until: "2027-01-10" } }), "2027-01-05")
    ).toBeNull();
    expect(
      nextOccurrence(rule({ start: "9998-12-28" }), "9998-12-29")
    ).toBeNull();
    expect(
      nextOccurrence(
        rule({ start: "9998-12-28" }),
        Date.parse("9998-12-29T00:00:00.000Z")
      )
    ).toBeNull();
  });

  test("from the earliest instants", () => {
    expect(
      nextOccurrence(
        rule({ start: "1900-01-01" }),
        Date.parse("0001-01-02T00:00:00.000Z")
      )?.date
    ).toBe("1900-01-01");
  });

  test("a day the holiday calendar does not cover", () => {
    const later = rule({ nonBusinessDay: { action: "skip" } });
    let error: unknown;
    try {
      nextOccurrence(later, "2036-01-01");
    } catch (caught) {
      error = caught;
    }
    expect(isRecurrenceError(error) && error.code).toBe(
      "OUTSIDE_HOLIDAY_CALENDAR"
    );
  });

  test("should refuse bad search points as programmer's errors", () => {
    const bad: [unknown, Error][] = [
      [
        "2027-1-4",
        new RangeError(
          'nextOccurrence: expected from as a calendar day like "2026-11-12" or an instant like "2026-11-12T07:05:31.123Z", received "2027-1-4"'
        ),
      ],
      [
        "2027-02-30T00:00:00.000Z",
        new RangeError(
          'nextOccurrence: expected from as a calendar day like "2026-11-12" or an instant like "2026-11-12T07:05:31.123Z", received "2027-02-30T00:00:00.000Z"'
        ),
      ],
      [
        "2027-01-04T06:00:00Z",
        new RangeError(
          'nextOccurrence: expected from as a calendar day like "2026-11-12" or an instant like "2026-11-12T07:05:31.123Z", received "2027-01-04T06:00:00Z"'
        ),
      ],
      [
        "0001-01-01T00:00:00.000Z",
        new RangeError(
          "nextOccurrence: from is outside the supported years 0001 to 9999"
        ),
      ],
      [Number.NaN, new RangeError("nextOccurrence: from is an invalid date")],
      [
        new Date(Number.NaN),
        new RangeError("nextOccurrence: from is an invalid date"),
      ],
      [
        8.64e15,
        new RangeError(
          "nextOccurrence: from is outside the supported years 0001 to 9999"
        ),
      ],
      [
        -8.64e15,
        new RangeError(
          "nextOccurrence: from is outside the supported years 0001 to 9999"
        ),
      ],
      [
        null,
        new TypeError(
          "nextOccurrence: expected from as a calendar day, a Date or a timestamp in milliseconds, received null"
        ),
      ],
      [
        { getTime: () => 0 },
        new TypeError(
          "nextOccurrence: expected from as a calendar day, a Date or a timestamp in milliseconds, received object"
        ),
      ],
    ];
    for (const [from, expected] of bad) {
      expect(() => nextOccurrence(rule({}), from as string)).toThrow(expected);
    }
  });
});

describe("nextOccurrence: options", () => {
  test("a time zone option that is not an object, or an unknown zone, is a programmer's error", () => {
    expect(() =>
      nextOccurrence(rule({}), "2027-01-04", "UTC" as unknown as undefined)
    ).toThrow(new TypeError("nextOccurrence: expected options as an object"));
    expect(() =>
      nextOccurrence(rule({}), "2027-01-04", { timeZone: "x".repeat(40) })
    ).toThrow(
      new RangeError(
        `nextOccurrence: unknown time zone "${"x".repeat(32)}", expected an IANA name like "Europe/Istanbul"`
      )
    );
  });

  test("a long text is echoed cut short", () => {
    expect(() => nextOccurrence(rule({}), "y".repeat(50))).toThrow(
      new RangeError(
        `nextOccurrence: expected from as a calendar day like "2026-11-12" or an instant like "2026-11-12T07:05:31.123Z", received "${"y".repeat(32)}"`
      )
    );
  });
});
