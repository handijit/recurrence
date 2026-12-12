import { instantToZonedTime, zonedTimeToInstant } from "@handijitcom/date";

import type { CalendarDay, TimeOfDay, TimeZoneOptions } from "../types";
import { isCalendarDay } from "./calendar-day.helper";

/** A search point read: a calendar day, or an instant in milliseconds. */
type ReadMoment =
  | { readonly kind: "day"; readonly day: CalendarDay }
  | { readonly kind: "instant"; readonly instant: number };

const DEFAULT_TIME_ZONE = "Europe/Istanbul";
// The data contract's instant (§5.1): ISO 8601 UTC with milliseconds and "Z", 24 characters.
const INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
// The instants date reads in a time zone: 0001-01-02T00:00Z to 9999-12-30T23:59:59.999Z.
const FIRST_INSTANT = -62135510400000;
const LAST_INSTANT = 253402214399999;
const MAX_ECHOED_LENGTH = 32;

const checkInstant = (
  instant: number,
  source: string,
  name: string
): number => {
  if (Number.isNaN(instant)) {
    throw new RangeError(`${source}: ${name} is an invalid date`);
  }
  if (instant < FIRST_INSTANT || instant > LAST_INSTANT) {
    throw new RangeError(
      `${source}: ${name} is outside the supported years 0001 to 9999`
    );
  }
  return instant;
};

/** Reads the data contract's UTC text; null for any other text. */
const instantOfText = (value: string): number | null => {
  if (!INSTANT_PATTERN.test(value)) return null;
  const instant = Date.parse(value);
  // Date.parse rolls 2026-02-30 over to March; the text must come back unchanged.
  return !Number.isNaN(instant) && new Date(instant).toISOString() === value
    ? instant
    : null;
};

/** What an argument may be, for the programmer's error that refuses it. */
type Expected = {
  /** The texts it takes. */
  readonly text: string;
  /** The values it takes. */
  readonly value: string;
};

const MOMENT: Expected = {
  text: 'a calendar day like "2026-11-12" or an instant like "2026-11-12T07:05:31.123Z"',
  value: "a calendar day, a Date or a timestamp in milliseconds",
};
const INSTANT: Expected = {
  text: 'an instant like "2026-11-12T07:05:31.123Z"',
  value: 'an instant (a Date, a timestamp or "2026-11-12T07:05:31.123Z")',
};

/**
 * Reads an instant: a `Date`, a number of milliseconds or the data contract's UTC text. Throws a
 * programmer's error naming `source` and what `expected` lists for anything else.
 */
const readInstant = (
  value: unknown,
  source: string,
  name: string,
  expected: Expected
): number => {
  if (typeof value === "string") {
    const instant = instantOfText(value);
    if (instant === null) {
      throw new RangeError(
        `${source}: expected ${name} as ${expected.text}, received "${value.slice(0, MAX_ECHOED_LENGTH)}"`
      );
    }
    return checkInstant(instant, source, name);
  }
  if (typeof value === "number") return checkInstant(value, source, name);
  let instant: number;
  try {
    // The internal time value, so a Date from another realm passes and a look-alike does not.
    instant = Date.prototype.getTime.call(value);
  } catch {
    throw new TypeError(
      `${source}: expected ${name} as ${expected.value}, received ${value === null ? "null" : typeof value}`
    );
  }
  return checkInstant(instant, source, name);
};

/**
 * Reads a search point: a "YYYY-MM-DD" text is a calendar day; a `Date`, a number of
 * milliseconds or the data contract's UTC text is an instant. Throws a programmer's error naming
 * `source` for anything else.
 */
const readMoment = (
  value: unknown,
  source: string,
  name: string
): ReadMoment =>
  isCalendarDay(value)
    ? { kind: "day", day: value as CalendarDay }
    : { kind: "instant", instant: readInstant(value, source, name, MOMENT) };

/** Reads an argument that must be an instant (a Date, milliseconds or the contract's UTC text). */
const readInstantArgument = (
  value: unknown,
  source: string,
  name: string
): number => {
  if (isCalendarDay(value)) {
    throw new TypeError(
      `${source}: expected ${name} as ${INSTANT.value}, received the calendar day "${value as CalendarDay}"`
    );
  }
  return readInstant(value, source, name, INSTANT);
};

/** Reads the time zone option; throws a programmer's error naming `source` for a bad one. */
const readTimeZone = (options: unknown, source: string): string => {
  if (options === undefined) return DEFAULT_TIME_ZONE;
  if (typeof options !== "object" || options === null) {
    throw new TypeError(`${source}: expected options as an object`);
  }
  const { timeZone = DEFAULT_TIME_ZONE } = options as TimeZoneOptions;
  if (typeof timeZone !== "string") {
    throw new TypeError(`${source}: expected timeZone as a string`);
  }
  try {
    // Only to tell a known zone from a typo; the reading itself is date's.
    new Intl.DateTimeFormat("en-US", { timeZone });
  } catch {
    throw new RangeError(
      `${source}: unknown time zone "${timeZone.slice(0, MAX_ECHOED_LENGTH)}", expected an IANA name like "Europe/Istanbul"`
    );
  }
  return timeZone;
};

/** The calendar day an instant falls on in a time zone. */
const dayOfInstant = (instant: number, timeZone: string): CalendarDay =>
  instantToZonedTime(instant, { timeZone }).date;

/** The instant a day and a time of day (00:00 for an all-day occurrence) happen in a time zone. */
const instantOf = (
  day: CalendarDay,
  time: TimeOfDay | null,
  timeZone: string
): number => zonedTimeToInstant(day, time ?? "00:00", { timeZone });

/** Writes an instant as the data contract's UTC text. */
const instantText = (instant: number): string =>
  new Date(instant).toISOString();

export {
  dayOfInstant,
  instantOf,
  instantText,
  readInstantArgument,
  readMoment,
  readTimeZone,
};
