import { isTimeOfDay } from "@handijitcom/date";

import { ISSUE_TEXTS } from "../constants/texts.constants";
import type { RuleIssue, RuleIssueCode } from "../types";
import { isRuleDay } from "./calendar-day.helper";
import { neverOccurs } from "./never-occurs.helper";

// The rule's schema, written out: a stored rule is JSON from the owner's table or a form, so
// every field is read as unknown and every failure becomes an issue the form can show.

const CALENDAR_FIELDS: ReadonlySet<string> = new Set([
  "schema",
  "frequency",
  "interval",
  "start",
  "time",
  "weekdays",
  "monthDays",
  "nthWeekday",
  "month",
  "end",
  "except",
  "nonBusinessDay",
]);
const METER_FIELDS: ReadonlySet<string> = new Set([
  "schema",
  "meter",
  "every",
  "start",
  "end",
]);
const ALL_FIELDS: ReadonlySet<string> = new Set([
  ...CALENDAR_FIELDS,
  ...METER_FIELDS,
]);
const NON_BUSINESS_FIELDS: ReadonlySet<string> = new Set([
  "action",
  "weekend",
  "halfDays",
]);
const FREQUENCIES: ReadonlySet<unknown> = new Set([
  "daily",
  "weekly",
  "monthly",
  "yearly",
]);
const METER_UNITS: ReadonlySet<unknown> = new Set(["km", "hour", "reading"]);
const NTHS: ReadonlySet<unknown> = new Set([1, 2, 3, 4, -1]);
const ACTIONS: ReadonlySet<unknown> = new Set(["skip", "forward", "backward"]);
const HALF_DAYS: ReadonlySet<unknown> = new Set(["workday", "holiday"]);

const MAX_INTERVAL = 999;
const MAX_COUNT = 10_000;
const MAX_EXCEPT = 1_000;
const MAX_EVERY = 1_000_000_000;
const MAX_READING = 1_000_000_000_000;
// 31 days and "last": a longer list can only repeat itself.
const MAX_MONTH_DAYS = 32;

type Fields = Readonly<Record<string, unknown>>;

/** The issue an until value fails with, or null. */
type UntilIssue = { code: RuleIssueCode; message: string } | null;

const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isIntegerIn = (
  value: unknown,
  min: number,
  max: number
): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;

const isWeekday = (value: unknown): boolean => isIntegerIn(value, 1, 7);

const isMonthDay = (value: unknown): boolean =>
  value === "last" || isIntegerIn(value, 1, 31);

const has = (fields: Fields, field: string): boolean =>
  Object.hasOwn(fields, field);

/** Collects issues; the form shows each at its field. */
class Issues {
  readonly list: RuleIssue[] = [];

  add(path: string, code: RuleIssueCode, message: string): void {
    this.list.push({ path, code, message });
  }

  unknownFields(
    fields: Fields,
    known: ReadonlySet<string>,
    prefix: string
  ): void {
    for (const field of Object.keys(fields)) {
      if (!known.has(field)) {
        const path = `${prefix}${field}`;
        this.add(path, "UNKNOWN_FIELD", ISSUE_TEXTS.UNKNOWN_FIELD(path));
      }
    }
  }
}

/** Checks a list field: an array of 1 to `max` items each passing `isItem`. */
const checkList = (
  issues: Issues,
  list: unknown,
  path: string,
  max: number,
  isItem: (item: unknown) => boolean,
  code: RuleIssueCode,
  message: string
): void => {
  if (!Array.isArray(list) || list.length === 0 || list.length > max) {
    issues.add(path, code, message);
    return;
  }
  const index = list.findIndex((item) => !isItem(item));
  if (index !== -1) issues.add(`${path}[${index}]`, code, message);
};

const checkNthWeekday = (issues: Issues, value: unknown): void => {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== 2 ||
    !NTHS.has(value.nth) ||
    !isWeekday(value.weekday)
  ) {
    issues.add(
      "nthWeekday",
      "INVALID_NTH_WEEKDAY",
      ISSUE_TEXTS.INVALID_NTH_WEEKDAY
    );
  }
};

const checkFrequencyFields = (issues: Issues, rule: Fields): void => {
  const { frequency } = rule;
  const monthly = frequency === "monthly" || frequency === "yearly";
  if (has(rule, "weekdays")) {
    if (frequency !== "weekly") {
      issues.add(
        "weekdays",
        "NOT_FOR_FREQUENCY",
        ISSUE_TEXTS.WEEKDAYS_NOT_WEEKLY
      );
    } else {
      checkList(
        issues,
        rule.weekdays,
        "weekdays",
        7,
        isWeekday,
        "INVALID_WEEKDAYS",
        ISSUE_TEXTS.INVALID_WEEKDAYS
      );
    }
  }
  if (has(rule, "monthDays")) {
    if (!monthly) {
      issues.add(
        "monthDays",
        "NOT_FOR_FREQUENCY",
        ISSUE_TEXTS.MONTH_DAYS_NOT_MONTHLY
      );
    } else {
      checkList(
        issues,
        rule.monthDays,
        "monthDays",
        MAX_MONTH_DAYS,
        isMonthDay,
        "INVALID_MONTH_DAYS",
        ISSUE_TEXTS.INVALID_MONTH_DAYS
      );
    }
  }
  if (has(rule, "nthWeekday")) {
    if (!monthly) {
      issues.add(
        "nthWeekday",
        "NOT_FOR_FREQUENCY",
        ISSUE_TEXTS.NTH_WEEKDAY_NOT_MONTHLY
      );
    } else if (has(rule, "monthDays")) {
      issues.add(
        "nthWeekday",
        "CONFLICTING_FIELDS",
        ISSUE_TEXTS.CONFLICTING_DAYS
      );
    } else {
      checkNthWeekday(issues, rule.nthWeekday);
    }
  }
  if (has(rule, "month")) {
    if (frequency !== "yearly") {
      issues.add("month", "NOT_FOR_FREQUENCY", ISSUE_TEXTS.MONTH_NOT_YEARLY);
    } else if (!isIntegerIn(rule.month, 1, 12)) {
      issues.add("month", "INVALID_MONTH", ISSUE_TEXTS.INVALID_MONTH);
    }
  }
};

/**
 * Checks `end`: exactly one of `count` and `until`. `checkUntil` checks an until value and
 * returns the issue it finds, if any.
 */
const checkEnd = (
  issues: Issues,
  end: unknown,
  checkUntil: (until: unknown) => UntilIssue
): void => {
  if (!isRecord(end) || Object.keys(end).length !== 1) {
    issues.add("end", "INVALID_END", ISSUE_TEXTS.INVALID_END);
  } else if (has(end, "count")) {
    if (!isIntegerIn(end.count, 1, MAX_COUNT)) {
      issues.add("end.count", "INVALID_COUNT", ISSUE_TEXTS.INVALID_COUNT);
    }
  } else if (!has(end, "until")) {
    issues.add("end", "INVALID_END", ISSUE_TEXTS.INVALID_END);
  } else {
    const issue = checkUntil(end.until);
    if (issue !== null) issues.add("end.until", issue.code, issue.message);
  }
};

const checkNonBusinessDay = (issues: Issues, value: unknown): void => {
  if (!isRecord(value)) {
    issues.add(
      "nonBusinessDay",
      "INVALID_NON_BUSINESS_DAY",
      ISSUE_TEXTS.INVALID_NON_BUSINESS_DAY_ACTION
    );
    return;
  }
  issues.unknownFields(value, NON_BUSINESS_FIELDS, "nonBusinessDay.");
  if (!ACTIONS.has(value.action)) {
    issues.add(
      "nonBusinessDay.action",
      "INVALID_NON_BUSINESS_DAY",
      ISSUE_TEXTS.INVALID_NON_BUSINESS_DAY_ACTION
    );
  }
  if (has(value, "weekend")) {
    const { weekend } = value;
    if (
      !Array.isArray(weekend) ||
      weekend.length > 6 ||
      !weekend.every(isWeekday) ||
      new Set(weekend).size !== weekend.length
    ) {
      issues.add(
        "nonBusinessDay.weekend",
        "INVALID_NON_BUSINESS_DAY",
        ISSUE_TEXTS.INVALID_WEEKEND
      );
    }
  }
  if (has(value, "halfDays") && !HALF_DAYS.has(value.halfDays)) {
    issues.add(
      "nonBusinessDay.halfDays",
      "INVALID_NON_BUSINESS_DAY",
      ISSUE_TEXTS.INVALID_HALF_DAYS
    );
  }
};

const checkCalendar = (issues: Issues, rule: Fields): void => {
  issues.unknownFields(rule, CALENDAR_FIELDS, "");
  if (!FREQUENCIES.has(rule.frequency)) {
    issues.add("frequency", "INVALID_FREQUENCY", ISSUE_TEXTS.INVALID_FREQUENCY);
  }
  if (has(rule, "interval") && !isIntegerIn(rule.interval, 1, MAX_INTERVAL)) {
    issues.add("interval", "INVALID_INTERVAL", ISSUE_TEXTS.INVALID_INTERVAL);
  }
  const { start } = rule;
  const startValid = isRuleDay(start);
  if (!startValid) {
    issues.add("start", "INVALID_DATE", ISSUE_TEXTS.INVALID_START);
  }
  if (has(rule, "time") && !isTimeOfDay(rule.time)) {
    issues.add("time", "INVALID_TIME", ISSUE_TEXTS.INVALID_TIME);
  }
  checkFrequencyFields(issues, rule);
  if (has(rule, "end")) {
    checkEnd(issues, rule.end, (until) => {
      if (!isRuleDay(until)) {
        return { code: "INVALID_DATE", message: ISSUE_TEXTS.INVALID_UNTIL };
      }
      if (startValid && until < (start as string)) {
        return {
          code: "UNTIL_BEFORE_START",
          message: ISSUE_TEXTS.UNTIL_BEFORE_START,
        };
      }
      return null;
    });
  }
  if (has(rule, "except")) {
    checkList(
      issues,
      rule.except,
      "except",
      MAX_EXCEPT,
      isRuleDay,
      "INVALID_EXCEPT",
      ISSUE_TEXTS.INVALID_EXCEPT
    );
  }
  if (has(rule, "nonBusinessDay")) {
    checkNonBusinessDay(issues, rule.nonBusinessDay);
    if (issues.list.length === 0 && neverOccurs(rule)) {
      issues.add("nonBusinessDay", "NEVER_OCCURS", ISSUE_TEXTS.NEVER_OCCURS);
    }
  }
};

const checkMeter = (issues: Issues, rule: Fields): void => {
  issues.unknownFields(rule, METER_FIELDS, "");
  if (!METER_UNITS.has(rule.meter)) {
    issues.add("meter", "INVALID_METER", ISSUE_TEXTS.INVALID_METER);
  }
  if (!isIntegerIn(rule.every, 1, MAX_EVERY)) {
    issues.add("every", "INVALID_EVERY", ISSUE_TEXTS.INVALID_EVERY);
  }
  const { start } = rule;
  const startValid = isIntegerIn(start, 0, MAX_READING);
  if (!startValid) {
    issues.add("start", "INVALID_READING", ISSUE_TEXTS.INVALID_METER_START);
  }
  if (has(rule, "end")) {
    checkEnd(issues, rule.end, (until) =>
      !isIntegerIn(until, 0, MAX_READING) || (startValid && until <= start)
        ? { code: "INVALID_READING", message: ISSUE_TEXTS.INVALID_METER_UNTIL }
        : null
    );
  }
};

/**
 * The rule as its JSON reads it: what its owner stores, read once. A field set to undefined is
 * left out (as TypeScript's optional fields read it, `{ ...rule, time: undefined }`), a hole in
 * an array is null, and a getter cannot answer differently on a second read. Null for a value
 * JSON cannot write (a cycle, a BigInt, a getter or a proxy that throws).
 */
const snapshotOf = (value: unknown): { readonly value: unknown } | null => {
  try {
    const text = JSON.stringify(value);
    return text === undefined ? null : { value: JSON.parse(text) as unknown };
  } catch {
    return null;
  }
};

/** The one issue of a value that is not a rule object. */
const notAnObject = (): RuleIssue[] => [
  { path: "", code: "NOT_AN_OBJECT", message: ISSUE_TEXTS.NOT_AN_OBJECT },
];

/** Checks a rule's JSON snapshot; see `checkRule`. */
const checkSnapshot = (value: unknown): RuleIssue[] => {
  if (!isRecord(value)) return notAnObject();
  const issues = new Issues();
  if (value.schema !== 1) {
    issues.add("schema", "UNSUPPORTED_SCHEMA", ISSUE_TEXTS.UNSUPPORTED_SCHEMA);
  }
  const calendar = has(value, "frequency");
  const meter = has(value, "meter");
  if (calendar && meter) {
    issues.add("", "BOTH_KINDS", ISSUE_TEXTS.BOTH_KINDS);
    issues.unknownFields(value, ALL_FIELDS, "");
  } else if (calendar) {
    checkCalendar(issues, value);
  } else if (meter) {
    checkMeter(issues, value);
  } else {
    issues.add("", "MISSING_KIND", ISSUE_TEXTS.MISSING_KIND);
    issues.unknownFields(value, ALL_FIELDS, "");
  }
  return issues.list;
};

export { checkSnapshot, notAnObject, snapshotOf };
