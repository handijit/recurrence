import { describe, expect, test } from "vitest";

import { catchUp, nextAfterCompletion } from "../lib/index";
import type { CalendarRule, CatchUpOptions } from "../lib/index";

describe("1.0.0 (previously @handijit/recurrence 0.1.2)", () => {
  test("nextAfterCompletion handed back the occurrence just done when a move back put it on the completion day", () => {
    // Daily, moved back off the weekend: Saturday 9 and Sunday 10 January 2027 land on Friday the
    // 8th. Done on Friday the 8th, 0.1.2 answered Saturday's occurrence, dated Friday the 8th.
    const daily: CalendarRule = {
      schema: 1,
      frequency: "daily",
      start: "2026-01-01",
      nonBusinessDay: { action: "backward" },
    };
    expect(nextAfterCompletion(daily, "2027-01-08")).toMatchObject({
      planned: "2027-01-11",
      date: "2027-01-11",
    });
    // The 1st of every month, moved back: Saturday 1 May 2027 (Labour Day) is on Friday 30 April.
    // Done that Friday, the next is June's, not May's again.
    const monthly: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      start: "2026-01-01",
      monthDays: [1],
      nonBusinessDay: { action: "backward" },
    };
    expect(nextAfterCompletion(monthly, "2027-04-30")).toMatchObject({
      planned: "2027-06-01",
      date: "2027-06-01",
    });
  });

  test("nextAfterCompletion threw NEVER_OCCURS for a rule done on a weekend day it skips", () => {
    // Weekly on the start's weekday, Monday, skipping weekends. 0.1.2 restarted it on the
    // completion's weekday, Saturday, which it always skips, and threw NEVER_OCCURS; it keeps its
    // Monday now.
    const weekly: CalendarRule = {
      schema: 1,
      frequency: "weekly",
      start: "2027-01-04",
      nonBusinessDay: { action: "skip" },
    };
    expect(nextAfterCompletion(weekly, "2027-03-13")).toMatchObject({
      planned: "2027-03-15",
      date: "2027-03-15",
    });
    // Every 14 days from that Monday, done on Sunday 14 March: counted from that week's Monday,
    // the 8th, two weeks on.
    expect(
      nextAfterCompletion(
        { ...weekly, frequency: "daily", interval: 14 },
        "2027-03-14"
      )?.planned
    ).toBe("2027-03-22");
  });

  test("nextAfterCompletion counts a monthly rule's month day from the completion day", () => {
    // Pins the archive's reading the owner kept: every 6 months from 15 January, done on 20 March,
    // is due on 20 September, not on the 15th.
    expect(
      nextAfterCompletion(
        { schema: 1, frequency: "monthly", interval: 6, start: "2026-01-15" },
        "2027-03-20"
      )?.planned
    ).toBe("2027-09-20");
  });

  test("catchUp named a calendar day as a value since and now take, then refused it", () => {
    const daily: CalendarRule = {
      schema: 1,
      frequency: "daily",
      start: "2027-01-01",
    };
    // 0.1.2: 'expected since as a calendar day, a Date or a timestamp in milliseconds'.
    expect(() =>
      catchUp(daily, { now: Date.now() } as unknown as CatchUpOptions)
    ).toThrow(
      new TypeError(
        'catchUp: expected since as an instant (a Date, a timestamp or "2026-11-12T07:05:31.123Z"), received undefined'
      )
    );
    // 0.1.2: 'expected now as a calendar day like "2026-11-12" or an instant like …'.
    expect(() => catchUp(daily, { since: 0, now: "yesterday" })).toThrow(
      new RangeError(
        'catchUp: expected now as an instant like "2026-11-12T07:05:31.123Z", received "yesterday"'
      )
    );
  });
});
