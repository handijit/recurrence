// Every example of the README, as written there: a README example that does not run is a bug.
import { describe, expect, test } from "vitest";

import {
  catchUp,
  checkRule,
  describeRule,
  lastOccurrence,
  nextAfterCompletion,
  nextOccurrence,
  nextThreshold,
  occurrencesBetween,
  ruleFromJson,
  ruleToJson,
} from "../lib/index";
import type { CalendarRule, MeterRule } from "../lib/index";

describe("README", () => {
  test("quick start", () => {
    const rent: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      start: "2027-01-01",
      time: "10:00",
      nonBusinessDay: { action: "forward" },
    };
    const stored = ruleToJson(rent);
    const rule = ruleFromJson(stored) as CalendarRule;
    expect(
      occurrencesBetween(rule, "2027-01-01", "2027-03-31").map((o) => o.date)
    ).toEqual(["2027-01-04", "2027-02-01", "2027-03-01"]);
    expect(
      nextOccurrence(rule, new Date("2027-01-04T08:00:00.000Z"))?.date
    ).toBe("2027-02-01");
    expect(describeRule(rule)).toBe(
      "Her ayın 1'inde, saat 10:00, 01.01.2027 tarihinden başlayarak, hafta sonuna ya da resmî tatile denk gelirse sonraki iş gününe alınır"
    );
  });

  test("checkRule", () => {
    expect(
      checkRule({
        schema: 1,
        frequency: "monthly",
        start: "2027-01-01",
        monthDays: [32],
      })
    ).toEqual([
      {
        path: "monthDays[0]",
        code: "INVALID_MONTH_DAYS",
        message:
          "Ayın günlerini 1 ile 31 arasında ya da “ayın son günü” olarak seçin; en az bir gün gerekir.",
      },
    ]);
  });

  test("the description in the introduction", () => {
    expect(
      describeRule({
        schema: 1,
        frequency: "monthly",
        start: "2027-01-01",
        nthWeekday: { nth: -1, weekday: 5 },
        time: "09:00",
        end: { count: 12 },
      })
    ).toBe(
      "Her ayın son Cuma günü, saat 09:00, 01.01.2027 tarihinden başlayarak, 12 kez"
    );
  });

  test("after completion", () => {
    const backDaily: CalendarRule = {
      schema: 1,
      frequency: "daily",
      start: "2026-01-01",
      nonBusinessDay: { action: "backward" },
    };
    expect(nextAfterCompletion(backDaily, "2027-01-08")?.date).toBe(
      "2027-01-11"
    );
    const firstOfMonth: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      start: "2026-02-01",
      monthDays: [1],
      nonBusinessDay: { action: "backward" },
    };
    expect(nextAfterCompletion(firstOfMonth, "2026-01-20")).toMatchObject({
      planned: "2026-02-01",
      date: "2026-01-30",
    });
    const july: CalendarRule = {
      schema: 1,
      frequency: "yearly",
      start: "2010-01-01",
      month: 7,
      monthDays: [15],
      nonBusinessDay: { action: "skip" },
    };
    expect(nextAfterCompletion(july, "2016-12-01")).toBeNull();
    const sixMonths: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      interval: 6,
      start: "2026-01-15",
    };
    expect(nextAfterCompletion(sixMonths, "2027-03-20")?.date).toBe(
      "2027-09-20"
    );
    const fortnight: CalendarRule = {
      schema: 1,
      frequency: "weekly",
      interval: 2,
      start: "2026-01-05",
      weekdays: [1],
    };
    expect(nextAfterCompletion(fortnight, "2027-03-18")?.date).toBe(
      "2027-03-29"
    );
    const mondays: CalendarRule = {
      schema: 1,
      frequency: "weekly",
      start: "2027-01-04",
      nonBusinessDay: { action: "skip" },
    };
    expect(nextAfterCompletion(mondays, "2027-03-13")?.date).toBe("2027-03-15");
    const fourteenDays: CalendarRule = {
      schema: 1,
      frequency: "daily",
      interval: 14,
      start: "2027-01-04",
    };
    // Thursday 18 March: that week's Monday is the 15th.
    expect(nextAfterCompletion(fourteenDays, "2027-03-18")?.date).toBe(
      "2027-03-29"
    );
    expect(
      nextAfterCompletion(
        { schema: 1, frequency: "yearly", start: "2020-10-29" },
        "2027-11-05"
      )?.date
    ).toBe("2028-11-05");
    const fromJanuary: CalendarRule = {
      schema: 1,
      frequency: "yearly",
      start: "2000-01-19",
      nonBusinessDay: { action: "skip" },
    };
    expect(nextAfterCompletion(fromJanuary, "2018-05-01")).toBeNull();
    expect(() =>
      nextAfterCompletion({ ...fromJanuary, start: "2010-07-15" }, "2027-04-23")
    ).toThrow(
      expect.objectContaining({
        issues: [expect.objectContaining({ code: "NEVER_OCCURS" })],
      })
    );
    const byMonths: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      interval: 12,
      start: "2027-01-23",
      nonBusinessDay: { action: "skip" },
    };
    expect(() => nextAfterCompletion(byMonths, "2027-04-23")).toThrow(
      expect.objectContaining({
        issues: [expect.objectContaining({ code: "NEVER_OCCURS" })],
      })
    );
  });

  test("NEVER_OCCURS and valid rules without occurrences", () => {
    const july = (start: string): CalendarRule => ({
      schema: 1,
      frequency: "yearly",
      interval: 2,
      start,
      month: 7,
      monthDays: [15],
      nonBusinessDay: { action: "skip" },
    });
    expect(checkRule(july("2015-07-16"))[0]?.code).toBe("NEVER_OCCURS");
    expect(checkRule(july("2014-07-16"))).toEqual([]);
    expect(
      occurrencesBetween(july("2014-07-16"), "2014-01-01", "2035-12-31").map(
        (o) => o.date
      )
    ).toEqual(["2016-07-15"]);
    expect(
      occurrencesBetween(
        {
          schema: 1,
          frequency: "monthly",
          start: "2028-01-01",
          monthDays: [1],
          end: { until: "2028-01-31" },
          nonBusinessDay: { action: "skip" },
        },
        "2028-01-01",
        "2028-12-31"
      )
    ).toEqual([]);
  });

  test("an instalment plan", () => {
    const plan: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      start: "2027-01-31",
      monthDays: ["last"],
      end: { count: 12 },
      nonBusinessDay: { action: "forward" },
    };
    expect(lastOccurrence(plan)?.date).toBe("2027-12-31");
  });

  test("reminders that survive the program being closed", () => {
    const rule: CalendarRule = {
      schema: 1,
      frequency: "daily",
      start: "2027-01-01",
      time: "09:00",
    };
    const result = catchUp(rule, {
      since: "2027-01-01T07:00:00.000Z",
      now: new Date("2027-01-05T07:00:00.000Z"),
      mode: "latest",
    });
    expect(result.due.map((o) => o.key)).toEqual(["2027-01-05"]);
    expect(result.next?.at).toBe("2027-01-06T06:00:00.000Z");
  });

  test("a maintenance plan", () => {
    const months: CalendarRule = {
      schema: 1,
      frequency: "monthly",
      interval: 12,
      start: "2026-01-01",
    };
    const km: MeterRule = { schema: 1, meter: "km", every: 15_000, start: 0 };
    const lastService = { date: "2027-03-10", km: 61_200 };
    const byDate = nextAfterCompletion(months, lastService.date);
    const byKm = nextThreshold(
      { ...km, start: lastService.km },
      lastService.km
    );
    expect(byDate?.date).toBe("2028-03-10");
    expect(byKm?.reading).toBe(76_200);
    const isDue = (today: string, currentKm: number): boolean =>
      currentKm >= (byKm?.reading ?? Infinity) ||
      today >= (byDate?.date ?? "9999-12-31");
    expect(isDue("2028-01-01", 70_000)).toBe(false);
    expect(isDue("2028-01-01", 76_200)).toBe(true);
    expect(isDue("2028-03-10", 0)).toBe(true);
  });
});
