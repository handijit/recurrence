import type { CalendarDay, CalendarRule, IsoWeekday, MonthDay } from "../types";
import { holidayEveryYearFrom } from "./business-day.helper";
import type { HalfDays } from "./business-day.helper";
import {
  formatDay,
  monthDayIn,
  partsOf,
  weekdayOf,
} from "./calendar-day.helper";

// Whether a rule that skips non-business days happens at all, and from when it no longer does.
// The rule is a checked one: its fields have their types, so they are read without checks.

type Fields = Readonly<Record<string, unknown>>;

const DEFAULT_WEEKEND: readonly IsoWeekday[] = [6, 7];

/** A day of the year a rule falls on every year. */
type YearDay = {
  /** The first day the rule falls on it. */
  readonly first: CalendarDay;
  /**
   * The first day the rule falls on it from which it is, every year, a public holiday; null
   * when it never is.
   */
  readonly holidayFrom: CalendarDay | null;
};

const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The first `day` of `month` on or after `from` in a rule year: `start`'s, every `step`. */
const yearDayOnOrAfter = (
  from: CalendarDay,
  start: CalendarDay,
  step: number,
  month: number,
  day: number
): CalendarDay => {
  const first = partsOf(start).year;
  let year = first + Math.ceil((partsOf(from).year - first) / step) * step;
  if (formatDay(year, month, day) < from) year += step;
  return formatDay(year, month, day);
};

/**
 * The days of the year a checked rule falls on when they are the same every year, else null:
 * only month days of yearly rules (and monthly every 12, 24 … months) are; an nth weekday and the
 * last day of February move.
 */
const yearDaysOf = (fields: Fields, halfDays: HalfDays): YearDay[] | null => {
  if (isRecord(fields.nthWeekday)) return null;
  const interval = (fields.interval as number | undefined) ?? 1;
  if (
    fields.frequency === "monthly"
      ? interval % 12 !== 0
      : fields.frequency !== "yearly"
  ) {
    return null;
  }
  const step = fields.frequency === "yearly" ? interval : interval / 12;
  const start = fields.start as CalendarDay;
  const parts = partsOf(start);
  const month = (fields.month as number | undefined) ?? parts.month;
  const monthDays = (fields.monthDays as readonly MonthDay[] | undefined) ?? [
    parts.day,
  ];
  const days: YearDay[] = [];
  for (const monthDay of monthDays) {
    // The same day in a common year (2001) and a leap year (2004), or not the same day each year.
    const day = partsOf(monthDayIn(2001, month, monthDay)).day;
    if (partsOf(monthDayIn(2004, month, monthDay)).day !== day) return null;
    const validFrom = holidayEveryYearFrom(month, day, halfDays);
    days.push({
      first: yearDayOnOrAfter(start, start, step, month, day),
      holidayFrom:
        validFrom === null
          ? null
          : yearDayOnOrAfter(
              validFrom > start ? validFrom : start,
              start,
              step,
              month,
              day
            ),
    });
  }
  return days;
};

/**
 * Whether a checked calendar rule that skips non-business days would never happen, whatever its
 * end: every day it can fall on is a weekend day, or a public holiday the law fixes to that day
 * of the year from its first one. A month day moves through the week, a religious holiday
 * through the year.
 */
const neverOccurs = (rule: Readonly<object>): boolean => {
  const fields = rule as Fields;
  const {
    action,
    weekend = DEFAULT_WEEKEND,
    halfDays = "workday",
  } = fields.nonBusinessDay as Fields;
  if (action !== "skip") return false;
  const off = new Set(weekend as readonly IsoWeekday[]);
  const start = fields.start as CalendarDay;
  if (fields.frequency === "weekly") {
    const weekdays = (fields.weekdays as readonly IsoWeekday[] | undefined) ?? [
      weekdayOf(start),
    ];
    return weekdays.every((day) => off.has(day));
  }
  if (isRecord(fields.nthWeekday)) {
    return off.has(fields.nthWeekday.weekday as IsoWeekday);
  }
  if (fields.frequency === "daily") {
    return (
      ((fields.interval as number | undefined) ?? 1) % 7 === 0 &&
      off.has(weekdayOf(start))
    );
  }
  const days = yearDaysOf(fields, halfDays as HalfDays);
  return (
    days !== null &&
    days.every(({ first, holidayFrom }) => holidayFrom === first)
  );
};

/**
 * From when a valid rule skips its every day for ever (null: never), as one on days the law made
 * holidays after it began (15 Temmuz from 2017): the walks stop there, inside the calendar.
 */
const skippedForEverFrom = (rule: CalendarRule): CalendarDay | null => {
  if (rule.nonBusinessDay?.action !== "skip") return null;
  const days = yearDaysOf(rule, rule.nonBusinessDay.halfDays ?? "workday");
  if (days === null) return null;
  const from = days.map(({ holidayFrom }) => holidayFrom);
  if (from.includes(null)) return null;
  return (from as CalendarDay[]).sort().at(-1) as CalendarDay;
};

export { neverOccurs, skippedForEverFrom };
