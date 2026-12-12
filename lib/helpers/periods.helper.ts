import { addDays, daysBetween } from "@handijitcom/date";

import type { CalendarDay } from "../types";
import {
  LAST_DAY,
  LAST_YEAR,
  monthDayIn,
  monthIndexOf,
  nthWeekdayIn,
  partsOf,
  weekdayOf,
} from "./calendar-day.helper";
import type { ResolvedCalendar } from "./resolve-rule.helper";

/**
 * A rule's periods: the days, weeks, months or years it repeats on, numbered from 0 (the one
 * holding `start`) in steps of `interval`. Every period after the first holds at least one planned
 * day (a week its weekdays, a month its month days or its nth weekday; only the first can lose
 * its days to `start`), so a walk over periods never stalls.
 */
type Periods = {
  /** The period a day falls in; negative before `start`. */
  readonly periodOf: (day: CalendarDay) => number;
  /** The planned days of a period, ascending, none before `start`; null past `LAST_DAY`. */
  readonly daysIn: (period: number) => readonly CalendarDay[] | null;
};

const dailyPeriods = ({ start, interval }: ResolvedCalendar): Periods => {
  const lastOffset = daysBetween(start, LAST_DAY);
  return {
    periodOf: (day) => Math.floor(daysBetween(start, day) / interval),
    daysIn: (period) => {
      const offset = period * interval;
      return offset > lastOffset ? null : [addDays(start, offset)];
    },
  };
};

const weeklyPeriods = ({
  start,
  interval,
  weekdays,
}: ResolvedCalendar): Periods => {
  // The Monday of the week holding `start`.
  const monday = addDays(start, 1 - weekdayOf(start));
  const lastOffset = daysBetween(monday, LAST_DAY);
  return {
    periodOf: (day) =>
      Math.floor(Math.floor(daysBetween(monday, day) / 7) / interval),
    daysIn: (period) => {
      const weekOffset = period * interval * 7;
      if (weekOffset > lastOffset) return null;
      const days: CalendarDay[] = [];
      for (const weekday of weekdays) {
        const offset = weekOffset + weekday - 1;
        if (offset > lastOffset) break;
        const day = addDays(monday, offset);
        if (day >= start) days.push(day);
      }
      return days;
    },
  };
};

/** The planned days of one month: its nth weekday, or its month days without repeats. */
const daysOfMonth = (
  rule: ResolvedCalendar,
  year: number,
  month: number
): CalendarDay[] => {
  if (rule.nth !== null) {
    return [nthWeekdayIn(year, month, rule.nth.nth, rule.nth.weekday)];
  }
  const days: CalendarDay[] = [];
  for (const monthDay of rule.monthDays) {
    const day = monthDayIn(year, month, monthDay);
    // Month days are ascending, so a clamped repeat (30 and 31 in February) is the last one.
    if (days.at(-1) !== day) days.push(day);
  }
  return days;
};

const monthlyPeriods = (rule: ResolvedCalendar): Periods => {
  const first = monthIndexOf(rule.start);
  return {
    periodOf: (day) => Math.floor((monthIndexOf(day) - first) / rule.interval),
    daysIn: (period) => {
      const index = first + period * rule.interval;
      const year = Math.floor(index / 12);
      if (year > LAST_YEAR) return null;
      return daysOfMonth(rule, year, (index % 12) + 1).filter(
        (day) => day >= rule.start
      );
    },
  };
};

const yearlyPeriods = (rule: ResolvedCalendar): Periods => {
  const first = partsOf(rule.start).year;
  return {
    periodOf: (day) => Math.floor((partsOf(day).year - first) / rule.interval),
    daysIn: (period) => {
      const year = first + period * rule.interval;
      if (year > LAST_YEAR) return null;
      return daysOfMonth(rule, year, rule.month).filter(
        (day) => day >= rule.start
      );
    },
  };
};

const BY_FREQUENCY = {
  daily: dailyPeriods,
  weekly: weeklyPeriods,
  monthly: monthlyPeriods,
  yearly: yearlyPeriods,
} as const;

/** The periods of a resolved rule. */
const periodsOf = (rule: ResolvedCalendar): Periods =>
  BY_FREQUENCY[rule.frequency](rule);

export type { Periods };
export { periodsOf };
