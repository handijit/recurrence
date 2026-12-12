import { addDays } from "@handijitcom/date";

import { ISSUE_TEXTS } from "../constants/texts.constants";
import RecurrenceError from "../core/RecurrenceError";
import { partsOf, weekdayOf } from "../helpers/calendar-day.helper";
import {
  dayOfInstant,
  readMoment,
  readTimeZone,
} from "../helpers/moment.helper";
import { neverOccurs } from "../helpers/never-occurs.helper";
import { periodsOf } from "../helpers/periods.helper";
import { parseCalendar, resolveParsed } from "../helpers/resolve-rule.helper";
import { dayOf, occurrenceOf, occurrencesFrom } from "../helpers/series.helper";
import type {
  CalendarDay,
  CalendarRule,
  Moment,
  Occurrence,
  RuleIssue,
  TimeZoneOptions,
} from "../types";

const SOURCE = "nextAfterCompletion";

/**
 * The rule restarted on the completion day, as if that were its `start`. A weekly rule keeps its
 * own weekdays (those of `start` when it lists none), and a rule every 7, 14 … days, whose weekday
 * never changes, restarts on the last day of that weekday on or before the completion; a monthly
 * or yearly rule takes the month day and the month it leaves to `start` from the completion day.
 */
const restart = (rule: CalendarRule, day: CalendarDay): CalendarRule => {
  if (rule.frequency === "weekly") {
    return {
      ...rule,
      start: day,
      weekdays: rule.weekdays ?? [weekdayOf(rule.start)],
    };
  }
  if (rule.frequency === "daily" && (rule.interval ?? 1) % 7 === 0) {
    const back = (weekdayOf(day) - weekdayOf(rule.start) + 7) % 7;
    return { ...rule, start: addDays(day, -back) };
  }
  return { ...rule, start: day };
};

/**
 * The next occurrence of a rule counted from the day its last occurrence was done rather than
 * from `start`: a periodic maintenance, a check-up "6 months after the last one". The rule
 * restarts on the completion day, as if that were its `start`, and the first occurrence of its
 * next period after the completion day is taken: "every 6 months" done on 20 March falls on
 * 20 September. A monthly or yearly rule takes the month day and the month it leaves to `start`
 * from the completion day; a weekly rule keeps its own weekdays, as does a rule every 7, 14 …
 * days: weekly on Monday done on a Saturday falls on the next Monday. A day moved back onto the
 * completion day or before it is the one just done and is passed over. `end.until`, `except` and
 * the holiday handling apply; `end.count` does not, as the owner counts what was done. A
 * completion before `start` (the rule has not begun) gives the rule's own first occurrence after
 * the completion day. Null when the occurrence would fall after `end.until` or once its days are
 * holidays it skips for ever (by a law later than `start`). Throws a `RecurrenceError` for an
 * invalid rule (also a monthly or yearly one that, restarted, would fall only on a day of the year
 * already a holiday it skips at `start`) or a day the holiday calendar does not cover.
 */
const nextAfterCompletion = (
  rule: CalendarRule,
  completed: Moment,
  options?: TimeZoneOptions
): Occurrence | null => {
  const timeZone = readTimeZone(options, SOURCE);
  const moment = readMoment(completed, SOURCE, "completed");
  const parsed = parseCalendar(rule, SOURCE);
  const day =
    moment.kind === "day" ? moment.day : dayOfInstant(moment.instant, timeZone);
  const { end, ...rest } = parsed;
  const until = end !== undefined && "until" in end ? end.until : null;
  const uncounted: CalendarRule = {
    ...rest,
    ...(until === null ? {} : { end: { until } }),
  };
  // Before `start` the rule has not begun: its own first occurrence after the completion day
  // is next. (A rule's days start in 1900, so a completion before then lands here too.)
  if (day < parsed.start) {
    return (
      occurrencesFrom(
        resolveParsed(uncounted),
        addDays(day, 1),
        timeZone
      ).next().value ?? null
    );
  }
  // Every occurrence of the restarted rule comes after the completion day.
  if (until !== null && until <= day) return null;
  const restartedRule = restart(uncounted, day);
  // A weekly rule keeps its weekdays, so only a monthly or yearly one, on the completion's day of
  // the year, can restart on days it always skips: an error when they already were holidays at
  // `start`; when the law made them holidays later, the walk gives null.
  const { month, day: monthDay } = partsOf(day);
  if (
    restartedRule.nonBusinessDay !== undefined &&
    neverOccurs(restartedRule) &&
    neverOccurs({
      month,
      monthDays: [monthDay],
      ...restartedRule,
      start: parsed.start,
    })
  ) {
    const issue: RuleIssue = {
      path: "nonBusinessDay",
      code: "NEVER_OCCURS",
      message: ISSUE_TEXTS.NEVER_OCCURS,
    };
    throw new RecurrenceError(issue.message, "INVALID_RULE", [issue]);
  }
  const restarted = resolveParsed(restartedRule);
  const periods = periodsOf(restarted);
  for (let period = 1; ; period += 1) {
    const days = periods.daysIn(period);
    if (days === null) return null;
    for (const planned of days) {
      if (restarted.lastDay !== null && planned > restarted.lastDay) {
        return null;
      }
      const date = dayOf(restarted, planned);
      // A day moved back onto the completion day (or before it) is the one just done.
      if (date !== null && date > day) {
        return occurrenceOf(restarted, planned, date, timeZone);
      }
    }
  }
};

export default nextAfterCompletion;
