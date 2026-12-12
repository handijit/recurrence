import { addDays } from "@handijitcom/date";

import type { CalendarDay, Occurrence } from "../types";
import {
  businessDayAfter,
  businessDayBefore,
  businessDayOnOrAfter,
  businessDayOnOrBefore,
  shiftDay,
} from "./business-day.helper";
import { FIRST_DAY, LAST_DAY } from "./calendar-day.helper";
import { instantOf, instantText } from "./moment.helper";
import { periodsOf } from "./periods.helper";
import type { Periods } from "./periods.helper";
import type { ResolvedCalendar } from "./resolve-rule.helper";

// The walk every query shares. Planned days come from the periods in order; an excluded day is
// dropped; the holiday handling keeps, drops or moves a day. Moving is monotone (a later planned
// day never lands before an earlier one's day), so a walk in planned order is a walk in day
// order and can stop at the first day past its bound.

/** Planned days on or after `from` (and `start`), up to the rule's last day, ascending. */
function* plannedFrom(
  rule: ResolvedCalendar,
  periods: Periods,
  from: CalendarDay
): Generator<CalendarDay> {
  const first = from > rule.start ? from : rule.start;
  for (let period = Math.max(0, periods.periodOf(first)); ; period += 1) {
    const days = periods.daysIn(period);
    if (days === null) return;
    for (const day of days) {
      if (day < first) continue;
      if (rule.lastDay !== null && day > rule.lastDay) return;
      yield day;
    }
  }
}

/** Planned days on or before `to` (and the rule's last day), down to `start`, descending. */
function* plannedTo(
  rule: ResolvedCalendar,
  periods: Periods,
  to: CalendarDay
): Generator<CalendarDay> {
  const bound = rule.lastDay ?? LAST_DAY;
  const last = bound < to ? bound : to;
  if (last < rule.start) return;
  for (let period = periods.periodOf(last); period >= 0; period -= 1) {
    // A period up to `last`'s is never past the series' last day.
    const days = periods.daysIn(period) as readonly CalendarDay[];
    for (let index = days.length - 1; index >= 0; index -= 1) {
      const day = days[index] as CalendarDay;
      if (day <= last) yield day;
    }
  }
}

/** The occurrence of a planned day that happens on `date`. */
const occurrenceOf = (
  rule: ResolvedCalendar,
  planned: CalendarDay,
  date: CalendarDay,
  timeZone: string
): Occurrence =>
  Object.freeze({
    key: planned,
    planned,
    date,
    time: rule.time,
    at: instantText(instantOf(date, rule.time, timeZone)),
  });

/** The day a planned day happens on, or null when it is excluded or skipped. */
const dayOf = (
  rule: ResolvedCalendar,
  planned: CalendarDay
): CalendarDay | null =>
  rule.except.has(planned) ? null : shiftDay(planned, rule.business);

/**
 * Where a forward walk may start so that it misses no occurrence on or after `from`: a planned
 * day on or before the last business day before `from` stays before `from` when moved forward.
 * Past `until`, only planned days up to `until` exist, so the probe is the last business day on
 * or before `until`: asking about the day after it would ask the calendar about a day the rule
 * never plans (past the calendar's last day when `until` is that day).
 */
const forwardScanStart = (
  rule: ResolvedCalendar,
  from: CalendarDay
): CalendarDay => {
  if (from <= rule.start) return rule.start;
  if (rule.business?.action !== "forward") return from;
  const lastBefore =
    rule.until !== null && from > rule.until
      ? businessDayOnOrBefore(rule.until, rule.business)
      : businessDayBefore(from, rule.business);
  return addDays(lastBefore, 1);
};

/**
 * Where a backward walk may start so that it misses no occurrence on or before `to`: a planned
 * day after the first business day after `to` cannot be moved back before it. Before `start`,
 * only planned days from `start` exist, so the probe is the first business day on or after
 * `start`, for the same reason.
 */
const backwardScanEnd = (
  rule: ResolvedCalendar,
  to: CalendarDay
): CalendarDay => {
  if (rule.business?.action !== "backward") return to;
  if (rule.until !== null && to >= rule.until) return rule.until;
  const firstAfter =
    to < rule.start
      ? businessDayOnOrAfter(rule.start, rule.business)
      : businessDayAfter(to, rule.business);
  return addDays(firstAfter, -1);
};

/**
 * Occurrences whose day is on or after `from` (and, with `to`, on or before it), in order. With
 * `to` the walk stops at the first planned day that can no longer land on or before it, so a
 * bounded query never asks the holiday calendar about a day past what it needs.
 */
function* occurrencesFrom(
  rule: ResolvedCalendar,
  from: CalendarDay,
  timeZone: string,
  to: CalendarDay | null = null
): Generator<Occurrence> {
  const periods = periodsOf(rule);
  // A count is of occurrences from the first one, so a counted rule is always walked from its start.
  const scanStart =
    rule.count === null ? forwardScanStart(rule, from) : rule.start;
  // Past `to`, only a day moved back can still land on it: up to the day before the first
  // business day after `to`. Asked only when a planned day passes `to`.
  let lastPlanned: CalendarDay | null = null;
  let happened = 0;
  for (const planned of plannedFrom(rule, periods, scanStart)) {
    // Stop before the next planned day once the count is reached: it may lie past the
    // holiday calendar, and it does not happen anyway.
    if (happened === rule.count) return;
    if (to !== null && planned > to) {
      lastPlanned ??= backwardScanEnd(rule, to);
      if (planned > lastPlanned) return;
    }
    const date = dayOf(rule, planned);
    if (date === null) continue;
    happened += 1;
    if (date >= from && (to === null || date <= to)) {
      yield occurrenceOf(rule, planned, date, timeZone);
    }
  }
}

/** Occurrences whose day is on or before `to`, latest first. */
function* occurrencesTo(
  rule: ResolvedCalendar,
  to: CalendarDay,
  timeZone: string
): Generator<Occurrence> {
  if (rule.count !== null) {
    // At most 10 000 occurrences: collected from the start, handed out latest first.
    yield* [...occurrencesFrom(rule, FIRST_DAY, timeZone, to)].reverse();
    return;
  }
  const periods = periodsOf(rule);
  for (const planned of plannedTo(rule, periods, backwardScanEnd(rule, to))) {
    const date = dayOf(rule, planned);
    if (date !== null && date <= to) {
      yield occurrenceOf(rule, planned, date, timeZone);
    }
  }
}

export { dayOf, occurrenceOf, occurrencesFrom, occurrencesTo };
