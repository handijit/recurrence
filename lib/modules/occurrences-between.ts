import { assertCalendarDay } from "../helpers/calendar-day.helper";
import { readTimeZone } from "../helpers/moment.helper";
import { readLimit, readOptions } from "../helpers/options.helper";
import { resolveCalendar } from "../helpers/resolve-rule.helper";
import { occurrencesFrom } from "../helpers/series.helper";
import type {
  CalendarDay,
  CalendarRule,
  Occurrence,
  TimeZoneOptions,
} from "../types";

/** Options of `occurrencesBetween`. */
type OccurrencesOptions = TimeZoneOptions & {
  /** At most this many occurrences, the earliest, 1 to 100 000. Default 1 000. */
  limit?: number;
};

const SOURCE = "occurrencesBetween";
const DEFAULT_LIMIT = 1_000;
const MAX_LIMIT = 100_000;

/**
 * The occurrences whose day (after any holiday move) is from `from` to `to`, both included,
 * earliest first; at most `limit` of them. For more, ask again from the day after the last one.
 * Throws a `RecurrenceError` for an invalid rule or a day the holiday calendar does not cover.
 */
const occurrencesBetween = (
  rule: CalendarRule,
  from: CalendarDay,
  to: CalendarDay,
  options?: OccurrencesOptions
): Occurrence[] => {
  const { limit } = readOptions(options, SOURCE);
  const timeZone = readTimeZone(options, SOURCE);
  const max = readLimit(limit, DEFAULT_LIMIT, MAX_LIMIT, SOURCE);
  assertCalendarDay(from, SOURCE, "from");
  assertCalendarDay(to, SOURCE, "to");
  const resolved = resolveCalendar(rule, SOURCE);
  const found: Occurrence[] = [];
  if (to < from) return found;
  for (const occurrence of occurrencesFrom(resolved, from, timeZone, to)) {
    found.push(occurrence);
    if (found.length === max) break;
  }
  return found;
};

export type { OccurrencesOptions };
export default occurrencesBetween;
