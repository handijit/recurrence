import { addDays } from "@handijitcom/date";

import { FIRST_DAY } from "../helpers/calendar-day.helper";
import {
  dayOfInstant,
  readInstantArgument,
  readTimeZone,
} from "../helpers/moment.helper";
import { readLimit, readOptions } from "../helpers/options.helper";
import { resolveCalendar } from "../helpers/resolve-rule.helper";
import { occurrencesFrom } from "../helpers/series.helper";
import type {
  CalendarRule,
  Moment,
  Occurrence,
  TimeZoneOptions,
} from "../types";

/** What `catchUp` hands back for the occurrences missed while the program was closed. */
type CatchUpMode = "all" | "latest" | "none";

/** Options of `catchUp`. */
type CatchUpOptions = TimeZoneOptions & {
  /** The last instant the owner generated occurrences: its last run. */
  since: Moment;
  /** Now. */
  now: Moment;
  /**
   * `"all"` (default) every missed occurrence; `"latest"` only the latest (a reminder that need
   * not repeat for every missed day); `"none"` none, counted as skipped.
   */
  mode?: CatchUpMode;
  /** With `"all"`, at most this many, the latest, 1 to 10 000. Default 100. */
  limit?: number;
};

/** The result of `catchUp`. */
type CatchUpResult = {
  /** The missed occurrences to generate now, earliest first: each started after `since`, at `now` or before. */
  readonly due: readonly Occurrence[];
  /** How many missed occurrences `mode` and `limit` left out. */
  readonly skipped: number;
  /**
   * The first occurrence after `now`: when to look again. When `since` is later than `now` (the
   * clock moved back since the last run), the first one after `since`, as the ones up to `since`
   * belong to that run. Null when the rule has ended.
   */
  readonly next: Occurrence | null;
};

const SOURCE = "catchUp";
const MODES: ReadonlySet<unknown> = new Set(["all", "latest", "none"]);
const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 10_000;

/**
 * The occurrences that started while the program was closed, from its last run (`since`) to
 * `now`, and the next one after `now`. When `since` is later than `now` (the clock moved back
 * since the last run), nothing is due and `next` is the first occurrence after `since`. Each
 * carries its stable `key`, so generating them again after a crash writes nothing twice. Throws
 * a `RecurrenceError` for an invalid rule or a day the holiday calendar does not cover.
 */
const catchUp = (
  rule: CalendarRule,
  options: CatchUpOptions
): CatchUpResult => {
  if (options === undefined) {
    throw new TypeError(`${SOURCE}: expected options with since and now`);
  }
  const { since, now, mode = "all", limit } = readOptions(options, SOURCE);
  const timeZone = readTimeZone(options, SOURCE);
  const from = readInstantArgument(since, SOURCE, "since");
  const to = readInstantArgument(now, SOURCE, "now");
  if (!MODES.has(mode)) {
    throw new RangeError(
      `${SOURCE}: expected mode as "all", "latest" or "none", received ${String(mode)}`
    );
  }
  const kept =
    mode === "all"
      ? readLimit(limit, DEFAULT_LIMIT, MAX_LIMIT, SOURCE)
      : mode === "latest"
        ? 1
        : 0;
  const resolved = resolveCalendar(rule, SOURCE);

  const due: Occurrence[] = [];
  let skipped = 0;
  // From the day before the last run, for the clock-change reason nextOccurrence gives.
  const day = dayOfInstant(from, timeZone);
  // Nothing happens before the first day a rule can hold.
  const scanFrom = day > FIRST_DAY ? addDays(day, -1) : FIRST_DAY;
  for (const occurrence of occurrencesFrom(resolved, scanFrom, timeZone)) {
    const at = Date.parse(occurrence.at);
    if (at <= from) continue;
    if (at > to) return { due, skipped, next: occurrence };
    due.push(occurrence);
    if (due.length > kept) {
      due.shift();
      skipped += 1;
    }
  }
  return { due, skipped, next: null };
};

export type { CatchUpMode, CatchUpOptions, CatchUpResult };
export default catchUp;
