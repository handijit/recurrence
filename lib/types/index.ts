/** A calendar day, "YYYY-MM-DD", without a time zone (data contract §5.1). */
type CalendarDay = string;

/** A time of day on the 24-hour clock, "HH:MM" (data contract §5.1). */
type TimeOfDay = string;

/**
 * A point to search from: a calendar day ("YYYY-MM-DD"), or an instant as a `Date`, a number of
 * milliseconds or the data contract's UTC text ("2026-11-12T07:05:31.123Z").
 */
type Moment = CalendarDay | Date | number;

/** A day of the week as ISO 8601 numbers it: 1 Monday … 7 Sunday. */
type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** How often a calendar rule repeats. */
type Frequency = "daily" | "weekly" | "monthly" | "yearly";

/** A day of the month, 1 to 31, or `"last"`. A day the month lacks falls on its last day. */
type MonthDay = number | "last";

/** The nth weekday of a month: the first to the fourth, or the last (`-1`). */
type NthWeekday = {
  /** 1 to 4, or -1 for the last one in the month. */
  readonly nth: 1 | 2 | 3 | 4 | -1;
  /** Which weekday, 1 Monday … 7 Sunday. */
  readonly weekday: IsoWeekday;
};

/** When a calendar rule stops: after a number of occurrences or on a planned day. */
type CalendarEnd =
  | {
      /** How many occurrences the rule yields, 1 to 10 000 (excluded and skipped ones do not count). */
      readonly count: number;
    }
  | {
      /** The last planned day an occurrence may have, "YYYY-MM-DD". */
      readonly until: CalendarDay;
    };

/** What happens to an occurrence planned on a weekend day or a public holiday. */
type NonBusinessDay = {
  /** Drop it, move it to the next business day, or move it to the one before. */
  readonly action: "skip" | "forward" | "backward";
  /** The days nobody works, 1 Monday … 7 Sunday. Default Saturday and Sunday; `[]` means public holidays only. */
  readonly weekend?: readonly IsoWeekday[];
  /** Whether an eve (a holiday from 13:00) counts as a working day. Default `"workday"`. */
  readonly halfDays?: "workday" | "holiday";
};

/**
 * A rule that repeats on the calendar, stored as JSON in its owner's table (`ruleToJson`). The
 * fields a frequency does not use are refused, so a stored rule has one reading.
 */
type CalendarRule = {
  /** The rule format, 1. */
  readonly schema: 1;
  /** Every day, week, month or year. */
  readonly frequency: Frequency;
  /** Every how many days, weeks, months or years, 1 to 999. Default 1. */
  readonly interval?: number;
  /** The first day the rule may fall on; the weeks, months and years are counted from here. */
  readonly start: CalendarDay;
  /** The time of day of every occurrence in the company's time zone; none for an all-day rule. */
  readonly time?: TimeOfDay;
  /** Weekly: the weekdays. Default the weekday of `start`. */
  readonly weekdays?: readonly IsoWeekday[];
  /** Monthly and yearly: the days of the month. Default the day of `start`. */
  readonly monthDays?: readonly MonthDay[];
  /** Monthly and yearly: the nth weekday instead of `monthDays`. */
  readonly nthWeekday?: NthWeekday;
  /** Yearly: the month, 1 to 12. Default the month of `start`. */
  readonly month?: number;
  /** When the rule stops. Default never. */
  readonly end?: CalendarEnd;
  /** Planned days that do not happen ("YYYY-MM-DD"), at most 1 000. */
  readonly except?: readonly CalendarDay[];
  /** What happens on a weekend day or a public holiday. Default nothing: the day stays. */
  readonly nonBusinessDay?: NonBusinessDay;
};

/** What a meter counts: kilometres, operating hours, or a reading of any other counter. */
type MeterUnit = "km" | "hour" | "reading";

/** When a meter rule stops: after a number of thresholds or at a reading. */
type MeterEnd =
  | {
      /** How many thresholds, 1 to 10 000. */
      readonly count: number;
    }
  | {
      /** The last reading a threshold may have. */
      readonly until: number;
    };

/**
 * A rule that repeats on a meter: a threshold every `every` units after `start` (service every
 * 10 000 km). Readings are whole numbers in the meter's own unit; a meter with decimals is read
 * as a scaled integer by its owner.
 */
type MeterRule = {
  /** The rule format, 1. */
  readonly schema: 1;
  /** What the meter counts. */
  readonly meter: MeterUnit;
  /** The step between thresholds, 1 to 1 000 000 000. */
  readonly every: number;
  /** The reading the steps are counted from, 0 to 1 000 000 000 000; the first threshold is `start + every`. */
  readonly start: number;
  /** When the rule stops. Default never. */
  readonly end?: MeterEnd;
};

/** A stored rule: on the calendar or on a meter. */
type RecurrenceRule = CalendarRule | MeterRule;

/** One occurrence of a calendar rule. */
type Occurrence = {
  /**
   * The occurrence's identity within its rule: the same for every run and every query, also when
   * the holiday handling moves its day. An owner keeps a unique index on (rule, key), so
   * generating twice writes once.
   */
  readonly key: string;
  /** The day the rule planned, "YYYY-MM-DD". */
  readonly planned: CalendarDay;
  /** The day it happens, "YYYY-MM-DD": `planned`, or the business day it was moved to. */
  readonly date: CalendarDay;
  /** The time of day, "HH:MM", or null for an all-day rule. */
  readonly time: TimeOfDay | null;
  /**
   * The instant it starts, in the data contract's UTC text: `date` at `time` (at 00:00 for an
   * all-day rule) on the company's clock.
   */
  readonly at: string;
};

/** One threshold of a meter rule. */
type MeterThreshold = {
  /** The threshold's identity within its rule, `"<unit>:<reading>"`; stable like `Occurrence.key`. */
  readonly key: string;
  /** The reading at which it falls due. */
  readonly reading: number;
};

/** Where a rule failed the check, for the form that edits it. */
type RuleIssue = {
  /** The field, as a path into the rule: `"interval"`, `"monthDays[2]"`, `"end.until"`; `""` for the rule. */
  readonly path: string;
  /** Why, for code. */
  readonly code: RuleIssueCode;
  /** Why, for the user, in Turkish. */
  readonly message: string;
};

/** Why a rule failed the check. */
type RuleIssueCode =
  | "NOT_AN_OBJECT"
  | "NOT_JSON"
  | "UNKNOWN_FIELD"
  | "UNSUPPORTED_SCHEMA"
  | "MISSING_KIND"
  | "BOTH_KINDS"
  | "INVALID_FREQUENCY"
  | "INVALID_INTERVAL"
  | "INVALID_DATE"
  | "INVALID_TIME"
  | "INVALID_WEEKDAYS"
  | "INVALID_MONTH_DAYS"
  | "INVALID_NTH_WEEKDAY"
  | "INVALID_MONTH"
  | "NOT_FOR_FREQUENCY"
  | "CONFLICTING_FIELDS"
  | "INVALID_END"
  | "INVALID_COUNT"
  | "UNTIL_BEFORE_START"
  | "INVALID_EXCEPT"
  | "INVALID_NON_BUSINESS_DAY"
  | "NEVER_OCCURS"
  | "INVALID_METER"
  | "INVALID_EVERY"
  | "INVALID_READING";

/** Why a `RecurrenceError` was thrown. */
type RecurrenceErrorCode = "INVALID_RULE" | "OUTSIDE_HOLIDAY_CALENDAR";

/** The option every function that reads or writes an instant takes. */
type TimeZoneOptions = {
  /** The company's IANA time zone (data contract §5.2). Default "Europe/Istanbul". */
  timeZone?: string;
};

export type {
  CalendarDay,
  CalendarEnd,
  CalendarRule,
  Frequency,
  IsoWeekday,
  MeterEnd,
  MeterRule,
  MeterThreshold,
  MeterUnit,
  Moment,
  MonthDay,
  NonBusinessDay,
  NthWeekday,
  Occurrence,
  RecurrenceErrorCode,
  RecurrenceRule,
  RuleIssue,
  RuleIssueCode,
  TimeOfDay,
  TimeZoneOptions,
};
