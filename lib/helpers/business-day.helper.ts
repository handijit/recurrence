import {
  FIXED_HOLIDAY_RULES,
  HOLIDAY_COVERAGE,
  isBusinessDay,
  nextBusinessDay,
  previousBusinessDay,
  rollToBusinessDay,
} from "@handijitcom/tr-codes";
import type { BusinessDayOptions, Weekday } from "@handijitcom/tr-codes";

import RecurrenceError from "../core/RecurrenceError";
import { ERROR_TEXTS } from "../constants/texts.constants";
import type { CalendarDay, IsoWeekday, NonBusinessDay } from "../types";

// Public holidays and business days are @handijitcom/tr-codes' (the single owner of the holiday
// calendar); this file turns a rule's `nonBusinessDay` into its options and keeps every call
// inside the calendar's coverage, where a day it does not know is the user's to fix.

/** A rule's holiday handling, ready for tr-codes. */
type BusinessRule = {
  readonly action: NonBusinessDay["action"];
  readonly options: BusinessDayOptions;
};

type HalfDays = NonNullable<NonBusinessDay["halfDays"]>;

/** The weekend in tr-codes' numbering (0 Sunday … 6 Saturday) from ISO weekdays. */
const toBusinessRule = ({
  action,
  weekend = [6, 7],
  halfDays = "workday",
}: NonBusinessDay): BusinessRule => ({
  action,
  options: {
    weekend: weekend.map((day: IsoWeekday) => (day % 7) as Weekday),
    halfDays,
  },
});

const outside = (day: CalendarDay): RecurrenceError =>
  new RecurrenceError(
    ERROR_TEXTS.OUTSIDE_HOLIDAY_CALENDAR(
      day,
      HOLIDAY_COVERAGE.from,
      HOLIDAY_COVERAGE.to
    ),
    "OUTSIDE_HOLIDAY_CALENDAR"
  );

/**
 * Runs a tr-codes call about `day`. A day outside the calendar, or a walk that leaves it (a
 * holiday at its edge), is a `RecurrenceError` the user can act on, not tr-codes' RangeError.
 * The options are checked rules and the days real ones, so the calendar's reach is the only
 * thing tr-codes can refuse.
 */
const covered = <T>(day: CalendarDay, call: () => T): T => {
  if (day < HOLIDAY_COVERAGE.from || day > HOLIDAY_COVERAGE.to) {
    throw outside(day);
  }
  try {
    return call();
  } catch {
    throw outside(day);
  }
};

/**
 * The day an occurrence planned on `day` happens: the day itself when it is a business day (or
 * when the rule has no holiday handling), else the business day after or before it, or null when
 * the rule skips it.
 */
const shiftDay = (
  day: CalendarDay,
  rule: BusinessRule | null
): CalendarDay | null => {
  if (rule === null) return day;
  return covered(day, () => {
    if (isBusinessDay(day, rule.options)) return day;
    if (rule.action === "skip") return null;
    return rollToBusinessDay(day, rule.action, rule.options);
  });
};

/** `day` itself when it is a business day, else the last business day before it. */
const businessDayOnOrBefore = (
  day: CalendarDay,
  rule: BusinessRule
): CalendarDay =>
  covered(day, () => rollToBusinessDay(day, "backward", rule.options));

/** `day` itself when it is a business day, else the first business day after it. */
const businessDayOnOrAfter = (
  day: CalendarDay,
  rule: BusinessRule
): CalendarDay =>
  covered(day, () => rollToBusinessDay(day, "forward", rule.options));

/** The last business day before `day`. */
const businessDayBefore = (day: CalendarDay, rule: BusinessRule): CalendarDay =>
  covered(day, () => previousBusinessDay(day, rule.options));

/** The first business day after `day`. */
const businessDayAfter = (day: CalendarDay, rule: BusinessRule): CalendarDay =>
  covered(day, () => nextBusinessDay(day, rule.options));

/**
 * From when a day of the year is a public holiday every year (null: never): a holiday the law
 * fixes to it with no end, or, when half days count, the eve before one (29 Ekim's 28 Ekim).
 * From the law's rules, not the dated calendar, so it holds past the calendar's last year.
 */
const holidayEveryYearFrom = (
  month: number,
  day: number,
  halfDays: HalfDays
): CalendarDay | null =>
  FIXED_HOLIDAY_RULES.find(
    (holiday) =>
      holiday.validTo === null &&
      holiday.month === month &&
      (holiday.day === day ||
        (holiday.eve && halfDays === "holiday" && holiday.day - 1 === day))
  )?.validFrom ?? null;

export type { BusinessRule, HalfDays };
export {
  businessDayAfter,
  businessDayBefore,
  businessDayOnOrAfter,
  businessDayOnOrBefore,
  holidayEveryYearFrom,
  shiftDay,
  toBusinessRule,
};
