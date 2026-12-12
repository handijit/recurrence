import { addDays } from "@handijitcom/date";

import { LAST_DAY } from "../helpers/calendar-day.helper";
import {
  dayOfInstant,
  readMoment,
  readTimeZone,
} from "../helpers/moment.helper";
import { resolveCalendar } from "../helpers/resolve-rule.helper";
import { occurrencesTo } from "../helpers/series.helper";
import type {
  CalendarRule,
  Moment,
  Occurrence,
  TimeZoneOptions,
} from "../types";

const SOURCE = "previousOccurrence";

/**
 * The previous occurrence from a point: for a calendar day, the last one on that day or before;
 * for an instant (now), the last one that started at it or before. Null before the first one.
 * Throws a `RecurrenceError` for an invalid rule or a day the holiday calendar does not cover.
 */
const previousOccurrence = (
  rule: CalendarRule,
  from: Moment,
  options?: TimeZoneOptions
): Occurrence | null => {
  const timeZone = readTimeZone(options, SOURCE);
  const moment = readMoment(from, SOURCE, "from");
  const resolved = resolveCalendar(rule, SOURCE);
  if (moment.kind === "day") {
    return occurrencesTo(resolved, moment.day, timeZone).next().value ?? null;
  }
  // From the day after, for the same reason nextOccurrence starts from the day before.
  const day = dayOfInstant(moment.instant, timeZone);
  // Nothing happens past the series' last day.
  const scanTo = day < LAST_DAY ? addDays(day, 1) : LAST_DAY;
  for (const occurrence of occurrencesTo(resolved, scanTo, timeZone)) {
    if (Date.parse(occurrence.at) <= moment.instant) return occurrence;
  }
  return null;
};

export default previousOccurrence;
