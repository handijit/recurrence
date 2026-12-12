import { addDays, getDaysInMonth, getIsoWeekday } from "@handijitcom/date";

import type { CalendarDay, IsoWeekday, MonthDay } from "../types";

// The day arithmetic is @handijitcom/date's (one owner); this file only reads and writes the
// "YYYY-MM-DD" text and asks date for the weekday and the length of a month.

/**
 * The days a rule lives in. date reads a wall clock in a time zone from the year 0001 to 9999
 * with a day's margin at each end; before 1910 Istanbul's clock was off UTC by minutes and seconds
 * (local mean time). From 1900 (a birthday's start) to the end of 9998 every zone and every
 * instant is well inside, and a series ends with 9998.
 */
const FIRST_DAY: CalendarDay = "1900-01-01";
const LAST_DAY: CalendarDay = "9998-12-31";
const LAST_YEAR = 9998;

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ECHOED_LENGTH = 32;

/** True for a real calendar day written "YYYY-MM-DD" in the years date supports (0001 to 9999). */
const isCalendarDay = (value: unknown): boolean => {
  if (typeof value !== "string" || !DAY_PATTERN.test(value)) return false;
  try {
    // date refuses 2026-02-30 and the year 0000.
    addDays(value, 0);
    return true;
  } catch {
    return false;
  }
};

/** True for a real calendar day a rule can hold: from `FIRST_DAY` to `LAST_DAY`. */
const isRuleDay = (value: unknown): value is CalendarDay =>
  isCalendarDay(value) &&
  (value as CalendarDay) >= FIRST_DAY &&
  (value as CalendarDay) <= LAST_DAY;

/** Checks an argument that must be a calendar day; throws a programmer's error naming `source`. */
const assertCalendarDay = (
  value: unknown,
  source: string,
  name: string
): void => {
  if (typeof value !== "string") {
    throw new TypeError(
      `${source}: expected ${name} as a calendar day like "2026-11-12", received ${typeof value}`
    );
  }
  if (!isCalendarDay(value)) {
    throw new RangeError(
      `${source}: expected ${name} as a real calendar day like "2026-11-12", received "${value.slice(0, MAX_ECHOED_LENGTH)}"`
    );
  }
};

const pad = (value: number, width: number): string =>
  String(value).padStart(width, "0");

/** Writes a year, a month and a day as "YYYY-MM-DD". */
const formatDay = (year: number, month: number, day: number): CalendarDay =>
  `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;

/** The year, the month (1 to 12) and the day of a "YYYY-MM-DD" text. */
const partsOf = (
  day: CalendarDay
): { year: number; month: number; day: number } => ({
  year: Number(day.slice(0, 4)),
  month: Number(day.slice(5, 7)),
  day: Number(day.slice(8, 10)),
});

/** Months since January of the year 0: the months two days are apart is a subtraction. */
const monthIndexOf = (day: CalendarDay): number => {
  const { year, month } = partsOf(day);
  return year * 12 + month - 1;
};

/** The weekday of a day, 1 Monday … 7 Sunday. */
const weekdayOf = (day: CalendarDay): IsoWeekday =>
  getIsoWeekday(day) as IsoWeekday;

/** The day a month day falls on in a month: a day the month lacks, and `"last"`, fall on its last day. */
const monthDayIn = (
  year: number,
  month: number,
  monthDay: MonthDay
): CalendarDay => {
  const length = getDaysInMonth(year, month);
  const day = monthDay === "last" ? length : Math.min(monthDay, length);
  return formatDay(year, month, day);
};

/** The nth (1 to 4, or -1 for the last) weekday of a month. */
const nthWeekdayIn = (
  year: number,
  month: number,
  nth: 1 | 2 | 3 | 4 | -1,
  weekday: IsoWeekday
): CalendarDay => {
  if (nth === -1) {
    const length = getDaysInMonth(year, month);
    const lastWeekday = weekdayOf(formatDay(year, month, length));
    return formatDay(year, month, length - ((lastWeekday - weekday + 7) % 7));
  }
  const firstWeekday = weekdayOf(formatDay(year, month, 1));
  return formatDay(
    year,
    month,
    1 + ((weekday - firstWeekday + 7) % 7) + (nth - 1) * 7
  );
};

export {
  assertCalendarDay,
  FIRST_DAY,
  formatDay,
  isCalendarDay,
  isRuleDay,
  LAST_DAY,
  LAST_YEAR,
  monthDayIn,
  monthIndexOf,
  nthWeekdayIn,
  partsOf,
  weekdayOf,
};
