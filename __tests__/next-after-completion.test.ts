import { describe, expect, test } from "vitest";

import { isRecurrenceError, nextAfterCompletion } from "../lib/index";
import type { CalendarRule } from "../lib/index";

const catchError = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected a throw");
};

describe("nextAfterCompletion: the restart", () => {
  test("restarts the rule on the completion day and takes its next period", () => {
    // Every 6 months from 15 January, done on 20 March: the month day is the completion's.
    const sixMonths = {
      schema: 1,
      frequency: "monthly",
      interval: 6,
      start: "2026-01-15",
    } as const;
    expect(nextAfterCompletion(sixMonths, "2027-03-20")).toMatchObject({
      planned: "2027-09-20",
      date: "2027-09-20",
      time: null,
    });
    expect(
      nextAfterCompletion({ ...sixMonths, monthDays: [1] }, "2027-03-20")
        ?.planned
    ).toBe("2027-09-01");
    // The last Friday, every 2 months.
    expect(
      nextAfterCompletion(
        { ...sixMonths, interval: 2, nthWeekday: { nth: -1, weekday: 5 } },
        "2027-03-20"
      )?.planned
    ).toBe("2027-05-28");
    const thirtyDays = {
      schema: 1,
      frequency: "daily",
      interval: 30,
      start: "2026-01-01",
    } as const;
    expect(nextAfterCompletion(thirtyDays, "2027-03-20")?.planned).toBe(
      "2027-04-19"
    );
    // Every 2 weeks on Monday, done on Thursday 18 March 2027: the Monday two weeks on.
    const fortnight = {
      schema: 1,
      frequency: "weekly",
      interval: 2,
      start: "2026-01-05",
      weekdays: [1],
    } as const;
    expect(nextAfterCompletion(fortnight, "2027-03-18")?.planned).toBe(
      "2027-03-29"
    );
    // Weekly with no weekdays listed: the weekday of the start (Monday), not of the completion.
    expect(
      nextAfterCompletion({ ...fortnight, weekdays: undefined }, "2027-03-18")
        ?.planned
    ).toBe("2027-03-29");
    // Yearly from 29 October, done on 5 November: the day and month are the completion's.
    const yearly = {
      schema: 1,
      frequency: "yearly",
      start: "2020-10-29",
    } as const;
    expect(nextAfterCompletion(yearly, "2027-11-05")?.planned).toBe(
      "2028-11-05"
    );
    expect(
      nextAfterCompletion(
        { ...yearly, month: 3, nthWeekday: { nth: 1, weekday: 1 } },
        "2027-11-05"
      )?.planned
    ).toBe("2028-03-06");
  });

  test("every 7, 14 … days keeps its weekday", () => {
    // Every 14 days from Monday 4 January 2027, done on Thursday 14 January: from Monday the 11th.
    const fortnightly = {
      schema: 1,
      frequency: "daily",
      interval: 14,
      start: "2027-01-04",
    } as const;
    expect(nextAfterCompletion(fortnightly, "2027-01-14")?.planned).toBe(
      "2027-01-25"
    );
    expect(nextAfterCompletion(fortnightly, "2027-01-11")?.planned).toBe(
      "2027-01-25"
    );
  });

  test("a completion on a weekend day restarts the rule on its own weekdays", () => {
    // Weekly on the start's weekday (Monday), skipping weekends, done on Saturday 13 March 2027.
    const weekly = {
      schema: 1,
      frequency: "weekly",
      start: "2027-01-04",
      nonBusinessDay: { action: "skip" },
    } as const;
    expect(nextAfterCompletion(weekly, "2027-03-13")?.planned).toBe(
      "2027-03-15"
    );
    expect(
      nextAfterCompletion({ ...weekly, interval: 2 }, "2027-03-13")?.planned
    ).toBe("2027-03-22");
    expect(nextAfterCompletion(weekly, "2027-03-15")?.planned).toBe(
      "2027-03-22"
    );
    // Every 7 days from that Monday, done on Sunday.
    const daily = { ...weekly, frequency: "daily", interval: 7 } as const;
    expect(nextAfterCompletion(daily, "2027-03-14")?.planned).toBe(
      "2027-03-15"
    );
  });

  test("reads an instant's day in the company's time zone and keeps the rule's time", () => {
    const daily = {
      schema: 1,
      frequency: "daily",
      interval: 5,
      start: "2026-01-01",
      time: "10:00",
    } as const;
    // 22:30 UTC on 19 March is already 20 March in Istanbul.
    expect(
      nextAfterCompletion(daily, new Date("2027-03-19T22:30:00.000Z"))
    ).toMatchObject({
      planned: "2027-03-25",
      at: "2027-03-25T07:00:00.000Z",
    });
  });
});

describe("nextAfterCompletion: what applies", () => {
  const monthly: CalendarRule = {
    schema: 1,
    frequency: "monthly",
    start: "2026-01-20",
    except: ["2027-04-20"],
    nonBusinessDay: { action: "forward" },
  };

  test("the exclusions, the holiday handling and the end date, not the count", () => {
    // 20 April excluded; 21 April is next.
    expect(
      nextAfterCompletion({ ...monthly, monthDays: [20, 21] }, "2027-03-20")
        ?.planned
    ).toBe("2027-04-21");
    // 20 April excluded, so May's.
    expect(nextAfterCompletion(monthly, "2027-03-20")?.planned).toBe(
      "2027-05-20"
    );
    // 1 May 2027, a Saturday and Labour Day, moves to Monday the 3rd.
    expect(
      nextAfterCompletion({ ...monthly, monthDays: [1] }, "2027-04-01")
    ).toMatchObject({
      planned: "2027-05-01",
      date: "2027-05-03",
    });
    expect(
      nextAfterCompletion(
        { ...monthly, end: { until: "2027-04-30" } },
        "2027-03-20"
      )
    ).toBeNull();
    expect(
      nextAfterCompletion(
        { ...monthly, end: { until: "2027-03-20" } },
        "2027-03-20"
      )
    ).toBeNull();
    expect(
      nextAfterCompletion({ ...monthly, end: { count: 1 } }, "2030-03-20")
        ?.planned
    ).toBe("2030-04-20");
  });

  test("a day moved back onto the completion day is the one just done", () => {
    const backward: CalendarRule = {
      ...monthly,
      monthDays: [1],
      nonBusinessDay: { action: "backward" },
    };
    // 1 May 2027 moves back to Friday 30 April: done that day, June's is next.
    expect(nextAfterCompletion(backward, "2027-04-30")?.planned).toBe(
      "2027-06-01"
    );
    expect(nextAfterCompletion(backward, "2027-04-29")).toMatchObject({
      planned: "2027-05-01",
      date: "2027-04-30",
    });
  });

  test("null past the end of the series", () => {
    const yearly = {
      schema: 1,
      frequency: "yearly",
      start: "2020-01-01",
    } as const;
    expect(nextAfterCompletion(yearly, "9998-06-01")).toBeNull();
    expect(
      nextAfterCompletion({ ...yearly, frequency: "weekly" }, "9998-12-30")
    ).toBeNull();
    expect(
      nextAfterCompletion(
        { schema: 1, frequency: "daily", start: "2020-01-01" },
        "9998-12-31"
      )
    ).toBeNull();
  });
});

describe("nextAfterCompletion: before the start and holidays made later", () => {
  test("a completion before the start gives the rule's own first occurrence after that day", () => {
    const monthly = {
      schema: 1,
      frequency: "monthly",
      start: "2027-03-15",
      end: { count: 2 },
    } as const;
    expect(nextAfterCompletion(monthly, "2027-01-20")?.planned).toBe(
      "2027-03-15"
    );
    expect(nextAfterCompletion(monthly, "2027-03-14")?.planned).toBe(
      "2027-03-15"
    );
    expect(nextAfterCompletion(monthly, "1850-01-01")?.planned).toBe(
      "2027-03-15"
    );
    expect(
      nextAfterCompletion(
        { ...monthly, end: { until: "2027-03-15" }, except: ["2027-03-15"] },
        "2027-01-20"
      )
    ).toBeNull();
  });

  test("null once the rule's days are holidays it skips, made so after its start", () => {
    // Yearly on 15 July from 2015, skipping holidays: a holiday from 2017.
    const july = {
      schema: 1,
      frequency: "yearly",
      start: "2015-07-15",
      nonBusinessDay: { action: "skip" },
    } as const;
    expect(nextAfterCompletion(july, "2016-07-15")).toBeNull();
    expect(nextAfterCompletion(july, "2015-07-15")?.planned).toBe("2016-07-15");
  });

  test("an error when a restart falls only on a day of the year already a holiday at the start", () => {
    // Every 12 months from 23 January; done on 23 April, it restarts on 23 April.
    const yearlyByMonths = {
      schema: 1,
      frequency: "monthly",
      interval: 12,
      start: "2027-01-23",
      nonBusinessDay: { action: "skip" },
    } as const;
    const error = catchError(() =>
      nextAfterCompletion(yearlyByMonths, "2027-04-23")
    );
    expect(isRecurrenceError(error)).toBe(true);
    expect(error).toMatchObject({
      code: "INVALID_RULE",
      message:
        "Bu kural hiç gerçekleşmez: seçilen bütün günler her zaman hafta sonuna ya da resmî tatile denk geliyor ve bu günler atlanıyor.",
      issues: [{ path: "nonBusinessDay", code: "NEVER_OCCURS" }],
    });
    // Done on 10 March, it restarts on 10 March.
    expect(nextAfterCompletion(yearlyByMonths, "2027-03-10")?.planned).toBe(
      "2028-03-10"
    );
  });
});
