import type { RecurrenceErrorCode, RuleIssue } from "../types";

/**
 * A rule that cannot be used, or a day the holiday calendar does not cover: what a user can
 * correct. `message` is the user's sentence in Turkish; `issues` lists every field that failed
 * (for `INVALID_RULE`). A programmer's mistake (a wrong argument type, a day that is not
 * "YYYY-MM-DD") is a `TypeError` or a `RangeError` instead.
 */
class RecurrenceError extends Error {
  /** Why: `INVALID_RULE` or `OUTSIDE_HOLIDAY_CALENDAR`. */
  readonly code: RecurrenceErrorCode;
  /** The fields that failed the check, for `INVALID_RULE`; empty otherwise. */
  readonly issues: readonly RuleIssue[];

  constructor(
    message: string,
    code: RecurrenceErrorCode,
    issues: readonly RuleIssue[] = []
  ) {
    super(message);
    this.name = "RecurrenceError";
    this.code = code;
    this.issues = Object.freeze([...issues]);
  }
}

export default RecurrenceError;
