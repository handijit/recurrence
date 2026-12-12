import { describe, expect, test } from "vitest";

import { checkRule } from "../lib/index";
import type { RuleIssue } from "../lib/index";

const calendar = (
  fields: Record<string, unknown> = {}
): Record<string, unknown> => ({
  schema: 1,
  frequency: "daily",
  start: "2027-01-01",
  ...fields,
});
const meter = (
  fields: Record<string, unknown> = {}
): Record<string, unknown> => ({
  schema: 1,
  meter: "km",
  every: 10_000,
  start: 0,
  ...fields,
});

/** "path CODE" for each issue, the shape the assertions read best in. */
const brief = (issues: readonly RuleIssue[]): string[] =>
  issues.map(({ path, code }) => `${path} ${code}`);

describe("checkRule: valid rules", () => {
  test.each([
    calendar(),
    calendar({ interval: 999, time: "23:59", end: { count: 10_000 } }),
    calendar({ frequency: "weekly", weekdays: [1, 2, 3, 4, 5, 6, 7] }),
    calendar({
      frequency: "monthly",
      monthDays: [1, 31, "last"],
      end: { until: "2027-01-01" },
    }),
    calendar({ frequency: "monthly", nthWeekday: { nth: -1, weekday: 7 } }),
    calendar({
      frequency: "yearly",
      month: 12,
      nthWeekday: { nth: 4, weekday: 1 },
    }),
    calendar({ start: "1900-01-01", except: ["9998-12-31"] }),
    calendar({ start: "9998-12-31" }),
    calendar({
      nonBusinessDay: { action: "skip", weekend: [], halfDays: "holiday" },
    }),
    calendar({
      nonBusinessDay: { action: "forward", weekend: [1, 2, 3, 4, 5, 6] },
    }),
    meter(),
    meter({ meter: "hour", every: 1_000_000_000, start: 1_000_000_000_000 }),
    meter({ meter: "reading", end: { count: 1 } }),
    meter({ end: { until: 1 } }),
  ])("%j", (rule) => {
    expect(checkRule(rule)).toEqual([]);
  });

  test("should read the rule as its JSON: a field set to undefined is left out", () => {
    expect(
      checkRule(
        calendar({ time: undefined, end: { count: 2, until: undefined } })
      )
    ).toEqual([]);
  });
});

describe("checkRule: what is not a rule", () => {
  test.each([null, undefined, 1, "rule", [], [calendar()], new Date(0)])(
    "%j",
    (value) => {
      expect(checkRule(value)).toEqual([
        {
          path: "",
          code: "NOT_AN_OBJECT",
          message: "Tekrar kuralı okunamadı: kural bir nesne olmalı.",
        },
      ]);
    }
  );

  test("should never throw: a cycle, a BigInt, a getter or a proxy that throws is one issue", () => {
    const cycle: Record<string, unknown> = calendar();
    cycle.self = cycle;
    const getter = Object.defineProperty(calendar(), "start", {
      enumerable: true,
      get: () => {
        throw new Error("boom");
      },
    });
    const proxy = new Proxy(calendar(), {
      ownKeys: () => {
        throw new Error("boom");
      },
    });
    for (const value of [cycle, calendar({ interval: 1n }), getter, proxy]) {
      expect(brief(checkRule(value))).toEqual([" NOT_AN_OBJECT"]);
    }
  });

  test("should hand out a new list every time", () => {
    const first = checkRule(null);
    first.push({ path: "x", code: "NOT_JSON", message: "" });
    expect(checkRule(null)).toHaveLength(1);
  });
});

describe("checkRule: the kind and the schema", () => {
  test("should name both kinds, neither kind and an unknown schema", () => {
    expect(
      brief(checkRule({ schema: 1, frequency: "daily", meter: "km", extra: 1 }))
    ).toEqual([" BOTH_KINDS", "extra UNKNOWN_FIELD"]);
    expect(
      brief(checkRule({ schema: 2, start: "2027-01-01", other: 1 }))
    ).toEqual([
      "schema UNSUPPORTED_SCHEMA",
      " MISSING_KIND",
      "other UNKNOWN_FIELD",
    ]);
    expect(checkRule({ schema: 1 })[0]?.message).toBe(
      "Tekrarın sıklığını (günlük, haftalık, aylık, yıllık) ya da sayaç adımını seçin."
    );
  });

  test("should name an unknown field with its path in the sentence", () => {
    expect(checkRule(calendar({ colour: "red" }))).toEqual([
      {
        path: "colour",
        code: "UNKNOWN_FIELD",
        message:
          'Tekrar kuralında tanınmayan bir alan var: "colour". Alanı silin ya da adını düzeltin.',
      },
    ]);
    expect(
      brief(checkRule(meter({ frequency: undefined, time: "09:00" })))
    ).toEqual(["time UNKNOWN_FIELD"]);
  });
});

describe("checkRule: calendar fields", () => {
  test.each<[Record<string, unknown>, string[]]>([
    [{ frequency: "hourly" }, ["frequency INVALID_FREQUENCY"]],
    [{ frequency: null }, ["frequency INVALID_FREQUENCY"]],
    [{ interval: 0 }, ["interval INVALID_INTERVAL"]],
    [{ interval: 1000 }, ["interval INVALID_INTERVAL"]],
    [{ interval: 1.5 }, ["interval INVALID_INTERVAL"]],
    [{ interval: "2" }, ["interval INVALID_INTERVAL"]],
    [{ start: "1899-12-31" }, ["start INVALID_DATE"]],
    [{ start: "9999-01-01" }, ["start INVALID_DATE"]],
    [{ start: "2027-02-29" }, ["start INVALID_DATE"]],
    [{ start: "2027-1-1" }, ["start INVALID_DATE"]],
    [{ start: 20270101 }, ["start INVALID_DATE"]],
    [{ start: undefined }, ["start INVALID_DATE"]],
    [{ time: "24:00" }, ["time INVALID_TIME"]],
    [{ time: "9:00" }, ["time INVALID_TIME"]],
    [{ time: null }, ["time INVALID_TIME"]],
  ])("%j", (fields, issues) => {
    expect(brief(checkRule(calendar(fields)))).toEqual(issues);
  });

  test.each<[Record<string, unknown>, string[]]>([
    [{ weekdays: [1] }, ["weekdays NOT_FOR_FREQUENCY"]],
    [{ frequency: "weekly", weekdays: [] }, ["weekdays INVALID_WEEKDAYS"]],
    [{ frequency: "weekly", weekdays: "1" }, ["weekdays INVALID_WEEKDAYS"]],
    [
      { frequency: "weekly", weekdays: [1, 2, 3, 4, 5, 6, 7, 1] },
      ["weekdays INVALID_WEEKDAYS"],
    ],
    [
      { frequency: "weekly", weekdays: [1, 0, 8] },
      ["weekdays[1] INVALID_WEEKDAYS"],
    ],
    // A hole reads as null in the rule's JSON.
    [
      // eslint-disable-next-line no-sparse-arrays -- the hole is the point
      { frequency: "weekly", weekdays: [1, , 3] },
      ["weekdays[1] INVALID_WEEKDAYS"],
    ],
    [{ monthDays: [1] }, ["monthDays NOT_FOR_FREQUENCY"]],
    [{ frequency: "weekly", monthDays: [1] }, ["monthDays NOT_FOR_FREQUENCY"]],
    [{ frequency: "monthly", monthDays: [] }, ["monthDays INVALID_MONTH_DAYS"]],
    [
      { frequency: "monthly", monthDays: [1, 32] },
      ["monthDays[1] INVALID_MONTH_DAYS"],
    ],
    [
      { frequency: "yearly", monthDays: ["first"] },
      ["monthDays[0] INVALID_MONTH_DAYS"],
    ],
    [
      { frequency: "monthly", monthDays: Array.from({ length: 33 }, () => 1) },
      ["monthDays INVALID_MONTH_DAYS"],
    ],
    [{ nthWeekday: { nth: 1, weekday: 1 } }, ["nthWeekday NOT_FOR_FREQUENCY"]],
    [
      {
        frequency: "monthly",
        monthDays: [1],
        nthWeekday: { nth: 1, weekday: 1 },
      },
      ["nthWeekday CONFLICTING_FIELDS"],
    ],
    [
      { frequency: "monthly", nthWeekday: { nth: 5, weekday: 1 } },
      ["nthWeekday INVALID_NTH_WEEKDAY"],
    ],
    [
      { frequency: "monthly", nthWeekday: { nth: 0, weekday: 1 } },
      ["nthWeekday INVALID_NTH_WEEKDAY"],
    ],
    [
      { frequency: "monthly", nthWeekday: { nth: 1, weekday: 8 } },
      ["nthWeekday INVALID_NTH_WEEKDAY"],
    ],
    [
      { frequency: "monthly", nthWeekday: { nth: 1 } },
      ["nthWeekday INVALID_NTH_WEEKDAY"],
    ],
    [
      { frequency: "monthly", nthWeekday: { nth: 1, weekday: 1, extra: 1 } },
      ["nthWeekday INVALID_NTH_WEEKDAY"],
    ],
    [
      { frequency: "monthly", nthWeekday: [1, 1] },
      ["nthWeekday INVALID_NTH_WEEKDAY"],
    ],
    [{ month: 1 }, ["month NOT_FOR_FREQUENCY"]],
    [{ frequency: "monthly", month: 1 }, ["month NOT_FOR_FREQUENCY"]],
    [{ frequency: "yearly", month: 0 }, ["month INVALID_MONTH"]],
    [{ frequency: "yearly", month: 13 }, ["month INVALID_MONTH"]],
    [{ frequency: "yearly", month: 2.5 }, ["month INVALID_MONTH"]],
  ])("%j", (fields, issues) => {
    expect(brief(checkRule(calendar(fields)))).toEqual(issues);
  });

  test.each<[Record<string, unknown>, string[]]>([
    [{ end: {} }, ["end INVALID_END"]],
    [{ end: 5 }, ["end INVALID_END"]],
    [{ end: [5] }, ["end INVALID_END"]],
    [{ end: { count: 1, until: "2027-02-01" } }, ["end INVALID_END"]],
    [{ end: { after: 3 } }, ["end INVALID_END"]],
    [{ end: { count: 0 } }, ["end.count INVALID_COUNT"]],
    [{ end: { count: 10_001 } }, ["end.count INVALID_COUNT"]],
    [{ end: { count: "3" } }, ["end.count INVALID_COUNT"]],
    [{ end: { until: "2027-02-30" } }, ["end.until INVALID_DATE"]],
    [{ end: { until: "9999-01-01" } }, ["end.until INVALID_DATE"]],
    [{ end: { until: "2026-12-31" } }, ["end.until UNTIL_BEFORE_START"]],
    // With no valid start, an end date has nothing to be before.
    [{ start: "x", end: { until: "1900-01-01" } }, ["start INVALID_DATE"]],
    [{ except: [] }, ["except INVALID_EXCEPT"]],
    [{ except: "2027-01-01" }, ["except INVALID_EXCEPT"]],
    [{ except: ["2027-01-01", "1899-12-31"] }, ["except[1] INVALID_EXCEPT"]],
    [
      { except: Array.from({ length: 1001 }, () => "2027-01-01") },
      ["except INVALID_EXCEPT"],
    ],
  ])("%j", (fields, issues) => {
    expect(brief(checkRule(calendar(fields)))).toEqual(issues);
  });

  test.each<[unknown, string[]]>([
    ["skip", ["nonBusinessDay INVALID_NON_BUSINESS_DAY"]],
    [{}, ["nonBusinessDay.action INVALID_NON_BUSINESS_DAY"]],
    [{ action: "later" }, ["nonBusinessDay.action INVALID_NON_BUSINESS_DAY"]],
    [{ action: "skip", extra: 1 }, ["nonBusinessDay.extra UNKNOWN_FIELD"]],
    [
      { action: "skip", weekend: 6 },
      ["nonBusinessDay.weekend INVALID_NON_BUSINESS_DAY"],
    ],
    [
      { action: "skip", weekend: [6, 6] },
      ["nonBusinessDay.weekend INVALID_NON_BUSINESS_DAY"],
    ],
    [
      { action: "skip", weekend: [0] },
      ["nonBusinessDay.weekend INVALID_NON_BUSINESS_DAY"],
    ],
    [
      { action: "skip", weekend: [1, 2, 3, 4, 5, 6, 7] },
      ["nonBusinessDay.weekend INVALID_NON_BUSINESS_DAY"],
    ],
    [
      { action: "skip", halfDays: "half" },
      ["nonBusinessDay.halfDays INVALID_NON_BUSINESS_DAY"],
    ],
  ])("nonBusinessDay %j", (nonBusinessDay, issues) => {
    expect(brief(checkRule(calendar({ nonBusinessDay })))).toEqual(issues);
  });

  test("should list every failing field, each with its sentence", () => {
    expect(
      checkRule(
        calendar({
          frequency: "weekly",
          interval: 0,
          weekdays: [],
          time: "25:00",
        })
      )
    ).toEqual([
      {
        path: "interval",
        code: "INVALID_INTERVAL",
        message: "Tekrar aralığı 1 ile 999 arasında bir tam sayı olmalı.",
      },
      {
        path: "time",
        code: "INVALID_TIME",
        message: "Saati 00:00 ile 23:59 arasında, SS:DD biçiminde girin.",
      },
      {
        path: "weekdays",
        code: "INVALID_WEEKDAYS",
        message: "Haftanın en az bir gününü seçin.",
      },
    ]);
  });
});

describe("checkRule: NEVER_OCCURS", () => {
  const never = (fields: Record<string, unknown>): string[] =>
    brief(checkRule(calendar(fields)));
  const NEVER = ["nonBusinessDay NEVER_OCCURS"];

  test("a weekly rule on weekend days only", () => {
    // 2 January 2027 is a Saturday: its weekday is the rule's when none are listed.
    expect(
      never({
        frequency: "weekly",
        start: "2027-01-02",
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
    expect(
      never({
        frequency: "weekly",
        weekdays: [5, 6],
        nonBusinessDay: { action: "skip", weekend: [5, 6] },
      })
    ).toEqual(NEVER);
    expect(
      never({
        frequency: "weekly",
        weekdays: [5, 6],
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
    // Moved, not skipped: it happens.
    expect(
      never({
        frequency: "weekly",
        start: "2027-01-02",
        nonBusinessDay: { action: "forward" },
      })
    ).toEqual([]);
  });

  test("an nth weekday on a weekend day", () => {
    expect(
      never({
        frequency: "monthly",
        nthWeekday: { nth: 1, weekday: 7 },
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
    expect(
      never({
        frequency: "yearly",
        nthWeekday: { nth: 1, weekday: 5 },
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
  });

  test("every 7 days from a weekend day", () => {
    expect(
      never({
        start: "2027-01-03",
        interval: 14,
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
    expect(
      never({
        start: "2027-01-03",
        interval: 3,
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
    expect(
      never({
        start: "2027-01-04",
        interval: 7,
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
  });

  test("a day of the year the law makes a holiday from the rule's first one", () => {
    expect(
      never({
        frequency: "yearly",
        start: "2027-10-29",
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
    // Every 24 months on 23 April.
    expect(
      never({
        frequency: "monthly",
        interval: 24,
        start: "2027-04-23",
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
    expect(
      never({
        frequency: "yearly",
        month: 5,
        monthDays: [1, 19],
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
    // One day of the two is not a holiday.
    expect(
      never({
        frequency: "yearly",
        month: 5,
        monthDays: [1, 2],
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
    // Monthly not every 12 months, and February's last day, move through the year.
    expect(
      never({
        frequency: "monthly",
        interval: 5,
        start: "2027-04-23",
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
    expect(
      never({
        frequency: "yearly",
        month: 2,
        monthDays: ["last"],
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
  });

  test("an eve is a holiday only when half days are", () => {
    const eve = { frequency: "yearly", start: "2027-10-28" };
    expect(never({ ...eve, nonBusinessDay: { action: "skip" } })).toEqual([]);
    expect(
      never({ ...eve, nonBusinessDay: { action: "skip", halfDays: "holiday" } })
    ).toEqual(NEVER);
  });

  test("a holiday the law made after the rule's first day lets the rule happen before it", () => {
    // 15 Temmuz is a holiday by the law of 29 October 2016, so from 15 July 2017.
    expect(
      never({
        frequency: "yearly",
        start: "2015-07-15",
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual([]);
    expect(
      never({
        frequency: "yearly",
        start: "2017-07-15",
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
    // Every 2 years from 16 July 2015: first on 15 July 2017, already a holiday.
    expect(
      never({
        frequency: "yearly",
        interval: 2,
        start: "2015-07-16",
        month: 7,
        monthDays: [15],
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(NEVER);
  });

  test("is checked only once every other field passes", () => {
    expect(
      never({
        frequency: "weekly",
        start: "2027-01-02",
        interval: 0,
        nonBusinessDay: { action: "skip" },
      })
    ).toEqual(["interval INVALID_INTERVAL"]);
  });
});

describe("checkRule: meter rules", () => {
  test.each<[Record<string, unknown>, string[]]>([
    [{ meter: "mile" }, ["meter INVALID_METER"]],
    [{ every: 0 }, ["every INVALID_EVERY"]],
    [{ every: 1_000_000_001 }, ["every INVALID_EVERY"]],
    [{ every: 1.5 }, ["every INVALID_EVERY"]],
    [{ start: -1 }, ["start INVALID_READING"]],
    [{ start: 1_000_000_000_001 }, ["start INVALID_READING"]],
    [{ start: "0" }, ["start INVALID_READING"]],
    [{ end: { until: 0 } }, ["end.until INVALID_READING"]],
    [{ start: 100, end: { until: 100 } }, ["end.until INVALID_READING"]],
    [{ end: { until: 1_000_000_000_001 } }, ["end.until INVALID_READING"]],
    [{ end: { until: 1.5 } }, ["end.until INVALID_READING"]],
    // With no valid start, any reading in range is a valid end.
    [{ start: -5, end: { until: 0 } }, ["start INVALID_READING"]],
    [{ end: { count: 0 } }, ["end.count INVALID_COUNT"]],
    [{ end: { count: 1, until: 5 } }, ["end INVALID_END"]],
  ])("%j", (fields, issues) => {
    expect(brief(checkRule(meter(fields)))).toEqual(issues);
  });

  test("should give each meter issue its sentence", () => {
    expect(
      checkRule({
        schema: 1,
        meter: "mile",
        every: 0,
        start: -1,
        end: { until: -2 },
      }).map(({ message }) => message)
    ).toEqual([
      "Sayaç türü km, çalışma saati ya da sayaç okuması olmalı.",
      "Sayaç adımı 1 ile 1.000.000.000 arasında bir tam sayı olmalı.",
      "Başlangıç okuması 0 ile 1.000.000.000.000 arasında bir tam sayı olmalı.",
      "Bitiş okuması başlangıç okumasından büyük ve en çok 1.000.000.000.000 olmalı.",
    ]);
  });
});
