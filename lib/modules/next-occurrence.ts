import { addDays } from "@handijitcom/date";

import { FIRST_DAY } from "../helpers/calendar-day.helper";
import {
  dayOfInstant,
  readMoment,
  readTimeZone,
} from "../helpers/moment.helper";
import { resolveCalendar } from "../helpers/resolve-rule.helper";
import { occurrencesFrom } from "../helpers/series.helper";
import type {
  CalendarRule,
  Moment,
  Occurrence,
  TimeZoneOptions,
} from "../types";

const SOURCE = "nextOccurrence";

/**
 * The next occurrence from a point: for a calendar day, the first one on that day or later; for
 * an instant (now), the first one that starts after it. Null when the rule has ended. Throws a
 * `RecurrenceError` for an invalid rule or a day the holiday calendar does not cover.
 */
const nextOccurrence = (
  rule: CalendarRule,
  from: Moment,
  options?: TimeZoneOptions
): Occurrence | null => {
  const timeZone = readTimeZone(options, SOURCE);
  const moment = readMoment(from, SOURCE, "from");
  const resolved = resolveCalendar(rule, SOURCE);
  if (moment.kind === "day") {
    return occurrencesFrom(resolved, moment.day, timeZone).next().value ?? null;
  }
  // From the day before: an occurrence late on the previous day can, across a clock change,
  // start on the instant's day.
  const day = dayOfInstant(moment.instant, timeZone);
  // Nothing happens before the first day a rule can hold.
  const scanFrom = day > FIRST_DAY ? addDays(day, -1) : FIRST_DAY;
  for (const occurrence of occurrencesFrom(resolved, scanFrom, timeZone)) {
    if (Date.parse(occurrence.at) > moment.instant) return occurrence;
  }
  return null;
};

export default nextOccurrence;
