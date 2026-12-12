// The occurrences of random rules, checked day by day against a reading of the rule written as
// plainly as possible: no periods, no scan bounds, no early stops. Inside the holiday calendar's
// coverage, so every move can be asked of tr-codes directly.
import { isBusinessDay, rollToBusinessDay } from "@handijitcom/tr-codes";
import { describe, expect, test } from "vitest";

import {
  checkRule,
  lastOccurrence,
  nextOccurrence,
  occurrencesBetween,
  previousOccurrence,
} from "../lib/index";
import type {
  CalendarRule,
  IsoWeekday,
  MonthDay,
  NonBusinessDay,
} from "../lib/index";

const DAY = 86_400_000;
const RULES = 300;
// Every walk stays well inside the calendar, which ends with 2035.
const HORIZON = "2034-12-31";
const SAFE = "2034-06-30";

// mulberry32: a fixed seed gives the same rules on every run.
const random = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};
const next = random(20_261_212);
const int = (min: number, max: number): number =>
  min + Math.floor(next() * (max - min + 1));
const pick = <T>(list: readonly T[]): T => list[int(0, list.length - 1)] as T;
const chance = (p: number): boolean => next() < p;

const time = (day: string): number => Date.parse(`${day}T00:00:00Z`);
const text = (instant: number): string =>
  new Date(instant).toISOString().slice(0, 10);
const add = (day: string, days: number): string => text(time(day) + days * DAY);
const between = (from: string, to: string): number =>
  Math.round((time(to) - time(from)) / DAY);
const weekday = (day: string): number =>
  ((new Date(time(day)).getUTCDay() + 6) % 7) + 1;
const length = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();
const parts = (day: string): { y: number; m: number; d: number } => ({
  y: Number(day.slice(0, 4)),
  m: Number(day.slice(5, 7)),
  d: Number(day.slice(8, 10)),
});

/** Whether the rule plans `day`, read straight from its fields. */
const plans = (rule: CalendarRule, day: string): boolean => {
  if (day < rule.start) return false;
  const interval = rule.interval ?? 1;
  const start = parts(rule.start);
  const at = parts(day);
  if (rule.frequency === "daily")
    return between(rule.start, day) % interval === 0;
  if (rule.frequency === "weekly") {
    const monday = add(rule.start, 1 - weekday(rule.start));
    if (Math.floor(between(monday, day) / 7) % interval !== 0) return false;
    return (rule.weekdays ?? [weekday(rule.start)]).includes(
      weekday(day) as IsoWeekday
    );
  }
  if (rule.frequency === "monthly") {
    if ((at.y * 12 + at.m - (start.y * 12 + start.m)) % interval !== 0)
      return false;
  } else if (
    (at.y - start.y) % interval !== 0 ||
    at.m !== (rule.month ?? start.m)
  ) {
    return false;
  }
  if (rule.nthWeekday !== undefined) {
    const { nth, weekday: wanted } = rule.nthWeekday;
    if (weekday(day) !== wanted) return false;
    return nth === -1
      ? at.d + 7 > length(at.y, at.m)
      : Math.ceil(at.d / 7) === nth;
  }
  const days = length(at.y, at.m);
  return (rule.monthDays ?? [start.d]).some(
    (monthDay) =>
      (monthDay === "last" ? days : Math.min(monthDay, days)) === at.d
  );
};

type Seen = { readonly planned: string; readonly date: string };

/** Every occurrence planned up to the horizon. */
const reference = (rule: CalendarRule): Seen[] => {
  const seen: Seen[] = [];
  const until =
    rule.end !== undefined && "until" in rule.end ? rule.end.until : null;
  const count =
    rule.end !== undefined && "count" in rule.end ? rule.end.count : null;
  const holiday = rule.nonBusinessDay;
  const options =
    holiday === undefined
      ? undefined
      : {
          weekend: (holiday.weekend ?? [6, 7]).map(
            (day) => (day % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6
          ),
          halfDays: holiday.halfDays ?? "workday",
        };
  for (let day = rule.start; day <= HORIZON; day = add(day, 1)) {
    if ((until !== null && day > until) || seen.length === count) break;
    if (!plans(rule, day) || rule.except?.includes(day) === true) continue;
    let date = day;
    if (holiday !== undefined && !isBusinessDay(day, options)) {
      if (holiday.action === "skip") continue;
      date = rollToBusinessDay(day, holiday.action, options);
    }
    seen.push({ planned: day, date });
  }
  return seen;
};

const randomRule = (): CalendarRule => {
  const frequency = pick(["daily", "weekly", "monthly", "yearly"] as const);
  const start = `${int(1990, 2024)}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`;
  const rule: { -readonly [K in keyof CalendarRule]: CalendarRule[K] } = {
    schema: 1,
    frequency,
    start,
  };
  if (chance(0.6)) rule.interval = pick([1, 2, 3, 5, 7, 12, 14, 24]);
  if (frequency === "weekly" && chance(0.7)) {
    rule.weekdays = [
      ...new Set(
        Array.from({ length: int(1, 4) }, () => int(1, 7) as IsoWeekday)
      ),
    ];
  }
  if ((frequency === "monthly" || frequency === "yearly") && chance(0.7)) {
    if (chance(0.6)) {
      rule.monthDays = [
        ...new Set(
          Array.from({ length: int(1, 3) }, () =>
            pick<MonthDay>([1, 2, 15, 19, 23, 29, 30, 31, "last"])
          )
        ),
      ];
    } else {
      rule.nthWeekday = {
        nth: pick([1, 2, 3, 4, -1] as const),
        weekday: int(1, 7) as IsoWeekday,
      };
    }
  }
  if (frequency === "yearly" && chance(0.5)) rule.month = int(1, 12);
  if (chance(0.5)) {
    rule.end = chance(0.5)
      ? { count: int(1, 30) }
      : { until: add(start, int(0, 3000)) };
  }
  if (chance(0.3))
    rule.except = Array.from({ length: int(1, 5) }, () =>
      add(start, int(0, 200))
    );
  if (chance(0.6)) {
    const holiday: {
      -readonly [K in keyof NonBusinessDay]: NonBusinessDay[K];
    } = {
      action: pick(["skip", "forward", "backward"] as const),
    };
    if (chance(0.4))
      holiday.weekend = pick<IsoWeekday[]>([
        [],
        [7],
        [5, 6],
        [1, 2, 3, 4, 5, 6],
      ]);
    if (chance(0.3)) holiday.halfDays = pick(["workday", "holiday"] as const);
    rule.nonBusinessDay = holiday;
  }
  return rule;
};

const show = (seen: Seen | null | undefined): string | null =>
  seen === null || seen === undefined ? null : `${seen.planned}>${seen.date}`;

describe("against a day-by-day reading of the rule", () => {
  const cases: { rule: CalendarRule; from: string; to: string }[] = [];
  while (cases.length < RULES) {
    const rule = randomRule();
    const from = add(rule.start, int(-40, 1500));
    const to = add(from, int(0, 400));
    if (checkRule(rule).length === 0 && to <= SAFE)
      cases.push({ rule, from, to });
  }

  test.each(cases)(
    "$rule.frequency rule from $rule.start",
    ({ rule, from, to }) => {
      const all = reference(rule);
      const window = all.filter(({ date }) => date >= from && date <= to);
      expect(
        occurrencesBetween(rule, from, to, { limit: 100_000 }).map(show)
      ).toEqual(window.map(show));

      const wantPrevious = all.filter(({ date }) => date <= to).at(-1);
      expect(show(previousOccurrence(rule, to))).toBe(show(wantPrevious));

      const wantNext = all.find(({ date }) => date >= from);
      if (wantNext !== undefined && wantNext.date <= SAFE) {
        expect(show(nextOccurrence(rule, from))).toBe(show(wantNext));
      }

      const count =
        rule.end !== undefined && "count" in rule.end ? rule.end.count : null;
      const until =
        rule.end !== undefined && "until" in rule.end ? rule.end.until : null;
      if (
        (count !== null && all.length === count) ||
        (until !== null && until <= SAFE)
      ) {
        expect(show(lastOccurrence(rule))).toBe(show(all.at(-1)));
      }
    }
  );
});
