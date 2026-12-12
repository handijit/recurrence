import { addDays } from "@handijitcom/date";

import parseRule from "../modules/parse-rule";
import type {
  CalendarDay,
  CalendarRule,
  Frequency,
  IsoWeekday,
  MeterRule,
  MeterUnit,
  MonthDay,
  NthWeekday,
  TimeOfDay,
} from "../types";
import { toBusinessRule } from "./business-day.helper";
import type { BusinessRule } from "./business-day.helper";
import { partsOf, weekdayOf } from "./calendar-day.helper";
import { skippedForEverFrom } from "./never-occurs.helper";

/** A checked calendar rule with every default filled in, as the series reads it. */
type ResolvedCalendar = {
  readonly frequency: Frequency;
  readonly interval: number;
  readonly start: CalendarDay;
  readonly time: TimeOfDay | null;
  /** Weekly: the weekdays, ascending. */
  readonly weekdays: readonly IsoWeekday[];
  /** Monthly and yearly, unless `nth`: the month days, ascending, "last" at the end. */
  readonly monthDays: readonly MonthDay[];
  readonly nth: NthWeekday | null;
  /** Yearly: the month. */
  readonly month: number;
  readonly count: number | null;
  /** `end.until`: whether the rule ends by a date. */
  readonly until: CalendarDay | null;
  /**
   * The last day a planned day can happen: `until`, or the day before the rule skips its every
   * day for ever (`skippedForEverFrom`) when that is earlier; null when neither. The walks stop
   * here. It differs from `until` only for a rule that skips non-business days, never for one
   * that moves them.
   */
  readonly lastDay: CalendarDay | null;
  readonly except: ReadonlySet<CalendarDay>;
  readonly business: BusinessRule | null;
};

/** A checked meter rule with its defaults filled in. */
type ResolvedMeter = {
  readonly unit: MeterUnit;
  readonly every: number;
  readonly start: number;
  readonly count: number | null;
  readonly until: number | null;
};

/** Checks a calendar rule (a `RecurrenceError` when it fails) and returns it canonical. */
const parseCalendar = (value: CalendarRule, source: string): CalendarRule => {
  const rule = parseRule(value);
  if ("meter" in rule) {
    throw new TypeError(
      `${source}: expected a calendar rule (one with a frequency), received a meter rule`
    );
  }
  return rule;
};

/** Fills in the defaults of a checked calendar rule. */
const resolveParsed = (rule: CalendarRule): ResolvedCalendar => {
  const start = partsOf(rule.start);
  const until =
    rule.end !== undefined && "until" in rule.end ? rule.end.until : null;
  const skippedFrom = skippedForEverFrom(rule);
  // Never `start` (that rule is refused), so the day before is a rule day.
  const lastBeforeSkipped =
    skippedFrom === null ? null : addDays(skippedFrom, -1);
  return {
    frequency: rule.frequency,
    interval: rule.interval ?? 1,
    start: rule.start,
    time: rule.time ?? null,
    weekdays: rule.weekdays ?? [weekdayOf(rule.start)],
    monthDays: rule.monthDays ?? [start.day],
    nth: rule.nthWeekday ?? null,
    month: rule.month ?? start.month,
    count:
      rule.end !== undefined && "count" in rule.end ? rule.end.count : null,
    until,
    lastDay:
      lastBeforeSkipped === null ||
      (until !== null && until < lastBeforeSkipped)
        ? until
        : lastBeforeSkipped,
    except: new Set(rule.except),
    business:
      rule.nonBusinessDay === undefined
        ? null
        : toBusinessRule(rule.nonBusinessDay),
  };
};

/** Checks a calendar rule (a `RecurrenceError` when it fails) and fills in its defaults. */
const resolveCalendar = (
  value: CalendarRule,
  source: string
): ResolvedCalendar => resolveParsed(parseCalendar(value, source));

/** Checks a meter rule (a `RecurrenceError` when it fails) and fills in its defaults. */
const resolveMeter = (value: MeterRule, source: string): ResolvedMeter => {
  const rule = parseRule(value);
  if (!("meter" in rule)) {
    throw new TypeError(
      `${source}: expected a meter rule (one with a meter), received a calendar rule`
    );
  }
  return {
    unit: rule.meter,
    every: rule.every,
    start: rule.start,
    count:
      rule.end !== undefined && "count" in rule.end ? rule.end.count : null,
    until:
      rule.end !== undefined && "until" in rule.end ? rule.end.until : null,
  };
};

export type { ResolvedCalendar, ResolvedMeter };
export { parseCalendar, resolveCalendar, resolveMeter, resolveParsed };
