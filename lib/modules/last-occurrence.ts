import { LAST_DAY } from "../helpers/calendar-day.helper";
import { readTimeZone } from "../helpers/moment.helper";
import { resolveCalendar } from "../helpers/resolve-rule.helper";
import { occurrencesTo } from "../helpers/series.helper";
import type { CalendarRule, Occurrence, TimeZoneOptions } from "../types";

const SOURCE = "lastOccurrence";

/**
 * The last occurrence of a rule that ends (a count or an end date): the end of an instalment
 * plan, of a course. Null for a rule that never ends, and for one whose every occurrence is
 * excluded or skipped. Throws a `RecurrenceError` for an invalid rule or a day the holiday
 * calendar does not cover.
 */
const lastOccurrence = (
  rule: CalendarRule,
  options?: TimeZoneOptions
): Occurrence | null => {
  const timeZone = readTimeZone(options, SOURCE);
  const resolved = resolveCalendar(rule, SOURCE);
  if (resolved.count === null && resolved.until === null) return null;
  return occurrencesTo(resolved, LAST_DAY, timeZone).next().value ?? null;
};

export default lastOccurrence;
